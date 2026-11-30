"""Sign-up starts with the email: a 6-digit code proves the address before the account exists.

The pending code lives in Redis (only its hash), expires, and allows a few wrong guesses.
"""

import hashlib
import hmac
import secrets

import redis
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.rate_limit import _unavailable
from app.core.security import create_sign_up_token
from app.models.user import User
from app.services.email import send_already_registered, send_sign_up_code


def _key(email: str) -> str:
    return "signup:code:" + hashlib.sha256(email.encode()).hexdigest()[:32]


def _hash(email: str, code: str) -> str:
    return hmac.new(settings.secret_key.encode(), f"{email}:{code}".encode(), "sha256").hexdigest()


def request_code(db: Session, store: redis.Redis, email: str) -> None:
    """Email a fresh code. An address that already has an account gets a note instead, and the
    answer is the same either way, so it never tells which addresses are registered."""
    if db.query(User.id).filter(User.email == email).first() is not None:
        send_already_registered(email)
        return
    code = f"{secrets.randbelow(10**6):06d}"
    try:
        store.delete(_key(email))
        store.hset(_key(email), mapping={"hash": _hash(email, code), "attempts": 0})
        store.expire(_key(email), settings.sign_up_code_ttl_minutes * 60)
    except redis.RedisError as exc:
        raise _unavailable() from exc
    send_sign_up_code(email, code)


def _wrong(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)


def verify_code(store: redis.Redis, email: str, code: str) -> str:
    """A sign-up token for a correct code; the code is spent either way after too many guesses."""
    key = _key(email)
    try:
        saved = store.hgetall(key)
        if not saved:
            raise _wrong("The code has expired. Ask for a new one")
        if int(saved[b"attempts"]) >= settings.sign_up_code_max_attempts:
            store.delete(key)
            raise _wrong("Too many wrong codes. Ask for a new one")
        if not hmac.compare_digest(saved[b"hash"].decode(), _hash(email, code)):
            store.hincrby(key, "attempts", 1)
            raise _wrong("Wrong code")
        store.delete(key)
    except redis.RedisError as exc:
        raise _unavailable() from exc
    return create_sign_up_token(email)
