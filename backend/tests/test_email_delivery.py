"""Emails go through the Celery worker, so a slow mail server never holds a request."""

from unittest.mock import Mock

import pytest

from app.core.config import settings
from app.services import email
from app.tasks import email as email_task


@pytest.fixture
def smtp(monkeypatch):
    monkeypatch.setattr(settings, "email_delivery", "smtp")
    monkeypatch.setattr(settings, "smtp_host", "mail.example.com")


def test_with_smtp_the_email_is_queued_for_the_worker(monkeypatch, smtp):
    queue = Mock()
    send_now = Mock()
    monkeypatch.setattr(email_task.send_email, "delay", queue)
    monkeypatch.setattr(email, "send_now", send_now)

    email.deliver("a@example.com", "Subject", "Body")

    queue.assert_called_once_with("a@example.com", "Subject", "Body")
    send_now.assert_not_called()


def test_when_the_queue_is_down_the_email_is_sent_directly(monkeypatch, smtp):
    monkeypatch.setattr(email_task.send_email, "delay", Mock(side_effect=ConnectionError("down")))
    send_now = Mock()
    monkeypatch.setattr(email, "send_now", send_now)

    email.deliver("a@example.com", "Subject", "Body")

    send_now.assert_called_once_with("a@example.com", "Subject", "Body")


def test_without_smtp_the_email_is_only_logged(monkeypatch, caplog):
    monkeypatch.setattr(settings, "email_delivery", "console")
    queue = Mock()
    monkeypatch.setattr(email_task.send_email, "delay", queue)

    email.send_sign_up_code("a@example.com", "123456")

    queue.assert_not_called()
    assert "123456" in caplog.text


def test_the_worker_retries_while_the_mail_server_is_unreachable():
    assert OSError in email_task.send_email.autoretry_for
    assert email_task.send_email.retry_kwargs["max_retries"] == 5
