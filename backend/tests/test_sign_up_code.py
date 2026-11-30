"""Sign-up needs a confirmed email: a 6-digit code is emailed and entered before the account."""

import pytest

from app.core.rate_limit import get_redis
from app.core.security import create_sign_up_token
from app.main import app
from app.models.user import User
from app.services import sign_up as sign_up_service

EMAIL = "olena@example.com"
PASSWORD = "correct-horse-battery-staple"


@pytest.fixture
def outbox(monkeypatch):
    sent = {"codes": [], "already": []}
    monkeypatch.setattr(
        sign_up_service, "send_sign_up_code", lambda to, code: sent["codes"].append((to, code))
    )
    monkeypatch.setattr(sign_up_service, "send_already_registered", sent["already"].append)
    return sent


def ask_code(api, email=EMAIL):
    return api.post("/api/v1/auth/sign-up/code", json={"email": email})


def verify(api, code, email=EMAIL):
    return api.post("/api/v1/auth/sign-up/verify", json={"email": email, "code": code})


def sign_up(api, token, email=EMAIL):
    return api.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": PASSWORD,
            "first_name": "Олена",
            "last_name": "Коваль",
            "role": "therapist",
            "email_token": token,
        },
    )


def test_the_code_from_the_email_lets_the_account_be_created(api, db_session, outbox):
    assert ask_code(api, " Olena@Example.com ").status_code == 200
    [(to, code)] = outbox["codes"]
    assert to == EMAIL
    assert len(code) == 6 and code.isdigit()

    response = verify(api, code)
    assert response.status_code == 200
    created = sign_up(api, response.json()["email_token"])

    assert created.status_code == 201
    assert created.json()["user"]["email_confirmed"] is True
    assert db_session.query(User).one().email == EMAIL


def test_sign_up_without_a_confirmed_email_is_refused(api, db_session):
    missing = api.post(
        "/api/v1/auth/register",
        json={"email": EMAIL, "password": PASSWORD, "first_name": "О", "last_name": "К",
              "role": "patient"},
    )
    forged = sign_up(api, "x" * 40)
    someone_elses = sign_up(api, create_sign_up_token("other@example.com"))

    assert missing.status_code == 422
    assert forged.status_code == 400
    assert someone_elses.status_code == 400
    assert db_session.query(User).count() == 0


def test_a_wrong_code_is_refused_and_too_many_spend_the_code(api, outbox):
    ask_code(api)
    [(_, code)] = outbox["codes"]
    wrong = "000000" if code != "000000" else "111111"

    assert verify(api, wrong).json()["detail"] == "Wrong code"
    for _ in range(4):
        verify(api, wrong)
    # Five wrong guesses: even the right code no longer works.
    response = verify(api, code)

    assert response.status_code == 400
    assert "Too many" in response.json()["detail"]


def test_a_code_works_once_and_a_new_one_replaces_the_old(api, outbox):
    store = app.dependency_overrides[get_redis]()
    ask_code(api)
    for key in store.scan_iter("mail:sign_up:wait:*"):
        store.delete(key)
    ask_code(api)
    (_, old), (_, new) = outbox["codes"]

    if old != new:
        assert verify(api, old).status_code == 400
    assert verify(api, new).status_code == 200
    assert verify(api, new).json()["detail"].startswith("The code has expired")


def test_the_code_is_kept_only_as_a_hash(api, outbox):
    store = app.dependency_overrides[get_redis]()
    ask_code(api)
    [(_, code)] = outbox["codes"]

    saved = b"".join(value for key in store.scan_iter("signup:code:*")
                     for value in store.hgetall(key).values())
    assert code.encode() not in saved


def test_an_address_with_an_account_gets_a_note_and_no_code(api, outbox):
    ask_code(api)
    [(_, code)] = outbox["codes"]
    sign_up(api, verify(api, code).json()["email_token"])
    store = app.dependency_overrides[get_redis]()
    for key in store.scan_iter("mail:sign_up:wait:*"):
        store.delete(key)

    again = ask_code(api)

    assert again.status_code == 200
    assert again.json() == ask_code(api, "fresh@example.com").json()
    assert outbox["already"] == [EMAIL]
    assert len(outbox["codes"]) == 2  # the first one, and the one for fresh@example.com


def test_a_new_code_can_be_asked_for_only_after_a_minute(api, outbox):
    ask_code(api)

    response = ask_code(api)

    assert response.status_code == 429
    assert 0 < int(response.headers["Retry-After"]) <= 60


def test_the_sign_up_token_is_not_a_login(api, outbox):
    ask_code(api)
    [(_, code)] = outbox["codes"]
    token = verify(api, code).json()["email_token"]

    response = api.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 401
