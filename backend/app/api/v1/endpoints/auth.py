import hashlib

import redis
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.api.deps import client_ip, get_current_active_user, require_trusted_origin
from app.core.config import settings
from app.core.rate_limit import RateLimiter, get_rate_limiter, get_redis, too_many_requests
from app.db.dependencies import get_db
from app.models.user import User
from app.schemas.auth import (
    AuthSession,
    ChangePasswordRequest,
    EmailConfirmationConfirmRequest,
    EmailConfirmationRequest,
    LoginRequest,
    PasswordResetConfirmRequest,
    PasswordResetRequest,
    RegisterRequest,
    SignUpCodeRequest,
    SignUpCodeVerify,
    SignUpEmailToken,
    UserRead,
)
from app.services import auth as auth_service
from app.services import sign_up as sign_up_service

router = APIRouter()


def _digest(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()[:32]


def _set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        settings.refresh_cookie_name,
        token,
        max_age=settings.refresh_token_max_days * 86400,
        path=settings.refresh_cookie_path,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="strict",
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        settings.refresh_cookie_name,
        path=settings.refresh_cookie_path,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="strict",
    )


def _no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


def _require_free(limiter: RateLimiter, key: str, limit: int) -> None:
    retry_after = limiter.retry_after(key, limit)
    if retry_after is not None:
        raise too_many_requests(retry_after)


def _limit_auth_email(
    limiter: RateLimiter, request: Request, purpose: str, email: str, *, check: bool = True
) -> None:
    """Throttle the emails with a link. Keyed by the address whether or not an account has it,
    so the limit never tells which addresses are registered. ``check=False`` only counts an
    email that is sent anyway (the first confirmation after sign-up)."""
    address = _digest(email)
    cooldown = f"mail:{purpose}:wait:{address}"
    hourly = f"mail:{purpose}:hour:{address}"
    per_ip = f"mail:ip:{client_ip(request)}"
    if check:
        _require_free(limiter, cooldown, 1)
        _require_free(limiter, hourly, settings.auth_email_max_per_hour)
        _require_free(limiter, per_ip, settings.auth_email_max_per_ip_per_hour)
    limiter.hit(cooldown, settings.auth_email_cooldown_seconds)
    limiter.hit(hourly, 3600)
    limiter.hit(per_ip, 3600)


@router.post("/sign-up/code", status_code=status.HTTP_200_OK)
def sign_up_code(
    payload: SignUpCodeRequest,
    request: Request,
    db: Session = Depends(get_db),
    limiter: RateLimiter = Depends(get_rate_limiter),
    store: redis.Redis = Depends(get_redis),
) -> dict[str, str]:
    """Step 1 of sign-up: email a 6-digit code to the address."""
    _limit_auth_email(limiter, request, "sign_up", payload.email)
    sign_up_service.request_code(db, store, payload.email)
    return {"message": "If this email can be used, a code has been sent"}


@router.post("/sign-up/verify", response_model=SignUpEmailToken)
def sign_up_verify(
    payload: SignUpCodeVerify,
    request: Request,
    limiter: RateLimiter = Depends(get_rate_limiter),
    store: redis.Redis = Depends(get_redis),
) -> SignUpEmailToken:
    """Step 2: the code from the email; returns the token that sign-up requires."""
    if (
        limiter.hit(f"signup:verify:ip:{client_ip(request)}", 3600)
        > settings.sign_up_verify_max_per_ip_per_hour
    ):
        raise too_many_requests(3600)
    return SignUpEmailToken(
        email_token=sign_up_service.verify_code(store, payload.email, payload.code)
    )


@router.post("/register", response_model=AuthSession, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    limiter: RateLimiter = Depends(get_rate_limiter),
) -> AuthSession:
    if (
        limiter.hit(f"register:ip:{client_ip(request)}", settings.register_window_seconds)
        > settings.register_max_per_ip
    ):
        raise too_many_requests(settings.register_window_seconds)

    user = auth_service.register_user(db, payload)
    session, refresh_token = auth_service.start_session(db, user)
    _set_refresh_cookie(response, refresh_token)
    _no_store(response)
    return session


@router.post("/login", response_model=AuthSession)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    limiter: RateLimiter = Depends(get_rate_limiter),
) -> AuthSession:
    ip = client_ip(request)
    window = settings.login_window_seconds
    if limiter.hit(f"login:ip:{ip}", window) > settings.login_max_attempts_per_ip:
        raise too_many_requests(window)

    email = _digest(payload.email)
    pair_key = f"login:fail:{ip}:{email}"
    email_key = f"login:fail:{email}"
    _require_free(limiter, pair_key, settings.login_max_failures)
    _require_free(limiter, email_key, settings.login_max_failures_per_email)

    try:
        user = auth_service.authenticate(db, payload.email, payload.password)
    except auth_service.InvalidCredentials:
        limiter.hit(pair_key, window)
        limiter.hit(email_key, window)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        ) from None

    limiter.reset(pair_key)
    session, refresh_token = auth_service.start_session(db, user)
    _set_refresh_cookie(response, refresh_token)
    _no_store(response)
    return session


@router.post(
    "/refresh",
    response_model=AuthSession,
    dependencies=[Depends(require_trusted_origin)],
)
def refresh(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    limiter: RateLimiter = Depends(get_rate_limiter),
) -> AuthSession | JSONResponse:
    if (
        limiter.hit(f"refresh:ip:{client_ip(request)}", settings.refresh_window_seconds)
        > settings.refresh_max_per_ip
    ):
        raise too_many_requests(settings.refresh_window_seconds)

    raw_token = request.cookies.get(settings.refresh_cookie_name)
    try:
        if not raw_token:
            raise auth_service.invalid_refresh()
        session, new_token = auth_service.refresh_session(db, raw_token)
    except HTTPException as exc:
        failure = JSONResponse({"detail": exc.detail}, status_code=exc.status_code)
        _clear_refresh_cookie(failure)
        _no_store(failure)
        return failure

    if new_token is not None:
        _set_refresh_cookie(response, new_token)
    _no_store(response)
    return session


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_trusted_origin)],
)
def logout(request: Request, db: Session = Depends(get_db)) -> Response:
    auth_service.end_session(db, request.cookies.get(settings.refresh_cookie_name))
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    _clear_refresh_cookie(response)
    return response


@router.post("/change-password", response_model=AuthSession)
def change_password(
    payload: ChangePasswordRequest,
    response: Response,
    user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
    limiter: RateLimiter = Depends(get_rate_limiter),
) -> AuthSession:
    key = f"password:fail:{user.id}"
    _require_free(limiter, key, settings.login_max_failures)

    try:
        session, refresh_token = auth_service.change_password(
            db, user, payload.current_password, payload.new_password
        )
    except auth_service.InvalidCredentials:
        limiter.hit(key, settings.login_window_seconds)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        ) from None

    _set_refresh_cookie(response, refresh_token)
    _no_store(response)
    return session


@router.post("/password-reset/request", status_code=status.HTTP_200_OK)
def password_reset_request(
    payload: PasswordResetRequest,
    request: Request,
    db: Session = Depends(get_db),
    limiter: RateLimiter = Depends(get_rate_limiter),
) -> dict[str, str]:
    _limit_auth_email(limiter, request, "password_reset", payload.email)
    auth_service.request_password_reset(db, payload.email)
    return {"message": "If an account exists for this email, a reset link will be sent"}


@router.post("/password-reset/confirm", status_code=status.HTTP_200_OK)
def password_reset_confirm(
    payload: PasswordResetConfirmRequest,
    db: Session = Depends(get_db),
) -> dict[str, str]:
    auth_service.reset_password(db, payload.token, payload.new_password)
    return {"message": "Password updated"}


@router.post("/email-confirmation/request", status_code=status.HTTP_200_OK)
def email_confirmation_request(
    payload: EmailConfirmationRequest,
    request: Request,
    db: Session = Depends(get_db),
    limiter: RateLimiter = Depends(get_rate_limiter),
) -> dict[str, str]:
    _limit_auth_email(limiter, request, "email_confirmation", payload.email)
    auth_service.request_email_confirmation(db, payload.email)
    return {"message": "If an account needs confirmation, a link will be sent"}


@router.post("/email-confirmation/confirm", status_code=status.HTTP_200_OK)
def email_confirmation_confirm(
    payload: EmailConfirmationConfirmRequest,
    db: Session = Depends(get_db),
) -> dict[str, str]:
    auth_service.confirm_email(db, payload.token)
    return {"message": "Email confirmed"}


@router.get("/me", response_model=UserRead)
def read_current_user(user: User = Depends(get_current_active_user)) -> User:
    return user
