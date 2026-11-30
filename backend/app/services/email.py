"""Emails to users. Locally ("console") they are only logged; with SMTP they are handed to the
Celery worker, so a slow mail server never makes a request wait."""

import logging
import smtplib
from email.message import EmailMessage

from app.core.config import settings

logger = logging.getLogger(__name__)


def send_now(recipient: str, subject: str, body: str) -> None:
    """Deliver one email over SMTP; raises on failure so the worker can retry it."""
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = settings.smtp_from_email
    message["To"] = recipient
    message.set_content(body)
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as smtp:
        smtp.ehlo()
        if settings.smtp_use_tls:
            smtp.starttls()
            smtp.ehlo()
        if settings.smtp_username:
            smtp.login(settings.smtp_username, settings.smtp_password)
        smtp.send_message(message)


def deliver(recipient: str, subject: str, body: str) -> None:
    if settings.email_delivery != "smtp" or not settings.smtp_host:
        logger.warning("Email to %s, %r:\n%s", recipient, subject, body)
        return
    # Imported here: the task module imports this one.
    from app.tasks.email import send_email

    try:
        send_email.delay(recipient, subject, body)
    except Exception:  # noqa: BLE001 - the queue is down: still try to get the email out.
        logger.exception("Could not queue an email to %s; sending it directly", recipient)
        try:
            send_now(recipient, subject, body)
        except (smtplib.SMTPException, OSError):
            logger.exception("Could not send an email to %s", recipient)


def send_auth_email(recipient: str, subject: str, path: str, token: str) -> None:
    link = f"{settings.frontend_url.rstrip('/')}{path}?token={token}"
    deliver(
        recipient,
        subject,
        f"Відкрийте це посилання, щоб продовжити:\n\n{link}\n\nПосилання дійсне 1 годину.",
    )


def send_sign_up_code(recipient: str, code: str) -> None:
    deliver(
        recipient,
        f"Код підтвердження: {code} — AIRehab",
        f"Ваш код для реєстрації в AIRehab: {code}\n\n"
        f"Введіть його на сторінці реєстрації. Код дійсний {settings.sign_up_code_ttl_minutes} "
        "хвилин.\n\nЯкщо ви не реєструвалися, просто проігноруйте цей лист.",
    )


def send_already_registered(recipient: str) -> None:
    """Someone asked for a sign-up code for an address that already has an account."""
    login = f"{settings.frontend_url.rstrip('/')}/login"
    deliver(
        recipient,
        "Обліковий запис уже існує — AIRehab",
        "Хтось намагався зареєструватися в AIRehab з цією поштою, але обліковий запис уже є.\n\n"
        f"Увійдіть: {login}\nЯкщо забули пароль, скористайтеся «Забули пароль?» на сторінці "
        "входу.\n\nЯкщо це були не ви, нічого робити не потрібно.",
    )
