import smtplib

from app.services.email import send_now
from app.tasks.celery_app import celery_app


@celery_app.task(
    name="emails.send",
    autoretry_for=(smtplib.SMTPException, OSError),
    retry_backoff=True,
    retry_kwargs={"max_retries": 5},
)
def send_email(recipient: str, subject: str, body: str) -> None:
    """Retried with growing pauses while the mail server is unreachable."""
    send_now(recipient, subject, body)
