"""Email confirmation, password reset, and the limits on the emails they send."""

import pytest

from app.core.rate_limit import get_rate_limiter
from app.main import app
from app.models.refresh_token import RefreshToken
from app.models.user import User
from app.core.security import create_sign_up_token
from app.services import auth as auth_service

PASSWORD = "correct-horse-battery-staple"
NEW_PASSWORD = "another-long-password-2026"


@pytest.fixture
def mails(monkeypatch):
    sent = []
    monkeypatch.setattr(
        auth_service,
        "send_auth_email",
        lambda recipient, subject, path, token: sent.append(
            {"to": recipient, "path": path, "token": token}
        ),
    )
    return sent


def limiter_store():
    return app.dependency_overrides[get_rate_limiter]()._client


def wait_out_the_minute():
    """What a minute does: the per-address pause is over, the hourly counters stay."""
    store = limiter_store()
    for key in store.scan_iter("mail:*:wait:*"):
        store.delete(key)


def register(api, email="ivan@example.com"):
    response = api.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": PASSWORD,
            "first_name": "Ivan",
            "last_name": "Petrenko",
            "role": "patient",
            "email_token": create_sign_up_token(email),
        },
    )
    assert response.status_code == 201
    return response.json()


def confirmation(api, email="ivan@example.com"):
    return api.post("/api/v1/auth/email-confirmation/request", json={"email": email})


def reset_request(api, email="ivan@example.com"):
    return api.post("/api/v1/auth/password-reset/request", json={"email": email})


def unconfirm(db_session):
    """An account from before sign-up required a confirmed email."""
    user = db_session.query(User).one()
    user.email_confirmed = False
    db_session.commit()


def test_sign_up_needs_no_confirmation_link_any_more(api, mails):
    session = register(api)

    assert session["user"]["email_confirmed"] is True
    assert mails == []


def test_an_older_unconfirmed_account_confirms_its_email_by_link(api, db_session, mails):
    register(api)
    unconfirm(db_session)

    assert confirmation(api).status_code == 200
    token = mails[0]["token"]
    assert api.post("/api/v1/auth/email-confirmation/confirm", json={"token": token}).status_code == 200
    db_session.expire_all()
    assert db_session.query(User).one().email_confirmed is True
    # The link works once.
    assert api.post("/api/v1/auth/email-confirmation/confirm", json={"token": token}).status_code == 400


def test_a_new_confirmation_link_replaces_the_old_one(api, db_session, mails):
    register(api)
    unconfirm(db_session)

    assert confirmation(api).status_code == 200
    wait_out_the_minute()
    assert confirmation(api).status_code == 200
    old, new = mails[0]["token"], mails[1]["token"]

    assert api.post("/api/v1/auth/email-confirmation/confirm", json={"token": old}).status_code == 400
    assert api.post("/api/v1/auth/email-confirmation/confirm", json={"token": new}).status_code == 200


def test_password_reset_sets_a_new_password_and_signs_out_everywhere(api, db_session, mails):
    register(api)
    mails.clear()

    assert reset_request(api).status_code == 200
    response = api.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": mails[0]["token"], "new_password": NEW_PASSWORD},
    )

    assert response.status_code == 200
    assert db_session.query(RefreshToken).count() == 0
    old = api.post("/api/v1/auth/login", json={"email": "ivan@example.com", "password": PASSWORD})
    new = api.post(
        "/api/v1/auth/login", json={"email": "ivan@example.com", "password": NEW_PASSWORD}
    )
    assert old.status_code == 401
    assert new.status_code == 200


def test_an_unknown_email_gets_the_same_answer_and_no_email(api, mails):
    known = register(api)["user"]["email"]
    mails.clear()

    unknown = reset_request(api, "nobody@example.com")
    existing = reset_request(api, known)

    assert unknown.status_code == existing.status_code == 200
    assert unknown.json() == existing.json()
    assert [mail["to"] for mail in mails] == [known]


def test_another_email_can_be_asked_for_only_after_a_minute(api, db_session, mails):
    register(api)
    unconfirm(db_session)
    assert confirmation(api).status_code == 200

    response = confirmation(api)

    assert response.status_code == 429
    assert 0 < int(response.headers["Retry-After"]) <= 60
    assert len(mails) == 1

    wait_out_the_minute()
    assert confirmation(api).status_code == 200


def test_no_more_than_five_emails_an_hour_to_one_address(api, mails):
    for _ in range(5):
        assert reset_request(api).status_code == 200
        wait_out_the_minute()

    response = reset_request(api)

    assert response.status_code == 429
    assert int(response.headers["Retry-After"]) > 60


def test_the_limit_does_not_reveal_whether_an_address_is_registered(api, mails):
    reset_request(api, "nobody@example.com")

    assert reset_request(api, "nobody@example.com").status_code == 429


def test_one_computer_cannot_flood_many_addresses(api, mails):
    for index in range(20):
        assert reset_request(api, f"person{index}@example.com").status_code == 200

    assert reset_request(api, "person20@example.com").status_code == 429


def test_the_reset_and_confirmation_limits_are_separate(api, db_session, mails):
    register(api)
    unconfirm(db_session)
    assert confirmation(api).status_code == 200

    # A confirmation email was just sent, yet a password reset may still be asked for.
    assert reset_request(api).status_code == 200
