"""S3-compatible object storage for videos.

Clients never send us URLs. They upload straight to the bucket using a short-lived
presigned POST that we sign, then refer to the file by its object key. The worker
reads the object from the one configured bucket, so nothing user-supplied is ever
fetched over HTTP.
"""

import re
import uuid
from pathlib import Path
from typing import Any, BinaryIO

import boto3
from botocore.client import Config
from botocore.exceptions import BotoCoreError, ClientError

from app.core.config import settings

# WebM is what most browsers record with MediaRecorder; the worker converts it before analysis.
ALLOWED_CONTENT_TYPES = {"video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm"}
KEY_RE = re.compile(r"^videos/(?P<owner>[A-Za-z0-9_-]{1,64})/[0-9a-f]{32}\.(mp4|mov|webm)$")
CHUNK_SIZE = 1024 * 1024


class StorageError(Exception):
    """Safe-to-show storage failure (never contains secrets or internal details)."""


def _client(endpoint_url: str | None) -> Any:
    """Build an S3 client.

    On AWS the endpoint and static credentials are empty: boto3 falls back to the
    regional endpoint and the instance role. Locally the endpoint is RustFS and the
    keys come from ``.env``.
    """
    client_kwargs: dict[str, Any] = {
        "region_name": settings.s3_region,
        "config": Config(
            signature_version="s3v4",
            s3={"addressing_style": settings.s3_addressing_style},
            connect_timeout=10,
            read_timeout=30,
            retries={"max_attempts": 3},
        ),
    }
    if endpoint_url:
        client_kwargs["endpoint_url"] = endpoint_url
    if settings.s3_access_key and settings.s3_secret_key:
        client_kwargs["aws_access_key_id"] = settings.s3_access_key
        client_kwargs["aws_secret_access_key"] = settings.s3_secret_key
    return boto3.client("s3", **client_kwargs)


def _internal_endpoint() -> str | None:
    return settings.s3_endpoint_url or None


def _public_endpoint() -> str | None:
    return settings.s3_public_endpoint_url or settings.s3_endpoint_url or None


def max_video_bytes() -> int:
    return settings.max_video_mb * 1024 * 1024


def new_video_key(owner_id: str, content_type: str) -> str:
    extension = ALLOWED_CONTENT_TYPES[content_type]
    return f"videos/{owner_id}/{uuid.uuid4().hex}.{extension}"


def is_valid_key(key: str) -> bool:
    """True for a well-formed video key, whoever owns it."""
    return KEY_RE.match(key) is not None


def is_owned_key(key: str, owner_id: str) -> bool:
    """True only for well-formed video keys that live under the caller's own prefix."""
    match = KEY_RE.match(key)
    return match is not None and match.group("owner") == owner_id


def create_upload(owner_id: str, content_type: str) -> dict[str, Any]:
    """Presigned POST: the bucket itself enforces size, type and expiry."""
    if content_type not in ALLOWED_CONTENT_TYPES:
        raise ValueError("Unsupported content type")
    key = new_video_key(owner_id, content_type)
    post = _client(_public_endpoint()).generate_presigned_post(
        Bucket=settings.s3_bucket,
        Key=key,
        Fields={"Content-Type": content_type},
        Conditions=[
            {"Content-Type": content_type},
            ["content-length-range", 1, max_video_bytes()],
        ],
        ExpiresIn=settings.upload_url_expire_seconds,
    )
    return {"key": key, "url": post["url"], "fields": post["fields"]}


def download_video(key: str, dest: Path) -> None:
    """Copy one object to `dest`, refusing anything over the size limit."""
    limit = max_video_bytes()
    client = _client(_internal_endpoint())
    try:
        head = client.head_object(Bucket=settings.s3_bucket, Key=key)
        if head["ContentLength"] > limit:
            raise StorageError("Video file is too large.")
        body = client.get_object(Bucket=settings.s3_bucket, Key=key)["Body"]
        size = 0
        with dest.open("wb") as out:
            for chunk in body.iter_chunks(CHUNK_SIZE):
                size += len(chunk)
                if size > limit:
                    raise StorageError("Video file is too large.")
                out.write(chunk)
    except (ClientError, BotoCoreError) as exc:
        raise StorageError("Could not download the video.") from exc


def upload_video(key: str, video: BinaryIO, content_type: str) -> None:
    """Store a demo video in the configured bucket."""
    try:
        _client(_internal_endpoint()).put_object(
            Bucket=settings.s3_bucket, Key=key, Body=video, ContentType=content_type
        )
    except (ClientError, BotoCoreError) as exc:
        raise StorageError("Could not upload the video.") from exc


def delete_video(key: str) -> None:
    """Delete one video from the configured bucket."""
    if not is_valid_key(key):
        raise StorageError("Invalid video key.")
    try:
        _client(_internal_endpoint()).delete_object(
            Bucket=settings.s3_bucket,
            Key=key,
        )
    except (ClientError, BotoCoreError) as exc:
        raise StorageError("Could not delete the video.") from exc


def create_video_url(key: str) -> str:
    if not is_valid_key(key):
        raise StorageError("Invalid video key.")
    try:
        return _client(_public_endpoint()).generate_presigned_url(
            "get_object",
            Params={
                "Bucket": settings.s3_bucket,
                "Key": key,
            },
            ExpiresIn=3600,
        )
    except (ClientError, BotoCoreError) as exc:
        raise StorageError("Could not create video URL.") from exc
