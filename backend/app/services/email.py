import logging
import smtplib
from email.message import EmailMessage

from app.core.config import settings

logger = logging.getLogger(__name__)


def send_auth_email(recipient: str, subject: str, path: str, token: str) -> None:
    link = f"{settings.frontend_url.rstrip('/')}{path}?token={token}"

    if settings.email_delivery != "smtp" or not settings.smtp_host:
        logger.warning("Auth email for %s would link to %s", recipient, link)
        return

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = settings.smtp_from_email
    message["To"] = recipient
    message.set_content(
        f"Відкрийте це посилання, щоб продовжити:\n\n{link}\n\nПосилання дійсне 1 годину."
    )

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as smtp:
            smtp.ehlo()
            if settings.smtp_use_tls:
                smtp.starttls()
                smtp.ehlo()
            if settings.smtp_username:
                smtp.login(settings.smtp_username, settings.smtp_password)
            smtp.send_message(message)
    except (smtplib.SMTPException, OSError):
        logger.exception("Could not send auth email to %s", recipient)
