from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
PLACEHOLDER_SECRET_PREFIXES = ("dev-secret-key", "replace-this", "change-me")


class Settings(BaseSettings):
    app_name: str = "Rehab AI API"
    environment: str = "production"
    api_v1_prefix: str = "/api/v1"

    seed_demo_data: bool = False
    demo_doctor_email: str = ""
    demo_patient_email: str = ""
    demo_password: SecretStr = SecretStr("")
    demo_video_file: str = ""

    secret_key: str = Field(min_length=32)
    access_token_expire_minutes: int = 15

    database_url: str = "postgresql+psycopg://rehab:rehab@localhost:5432/rehab_ai"
    redis_url: str = "redis://localhost:6379/0"

    # S3-compatible video storage (any S3-compatible service). Leave the endpoint and
    # credentials empty on AWS: boto3 then uses the regional S3 endpoint and the
    # instance role, so no long-lived access keys are needed.
    s3_endpoint_url: str = ""
    # Address clients use to reach storage; defaults to s3_endpoint_url.
    s3_public_endpoint_url: str | None = None
    s3_bucket: str = "rehab-videos"
    s3_access_key: str = ""
    s3_secret_key: str = ""
    # Path-style is required by RustFS/MinIO locally; AWS S3 prefers virtual-hosted.
    s3_addressing_style: Literal["path", "virtual"] = "path"
    s3_region: str = "us-east-1"
    upload_url_expire_seconds: int = 600
    max_video_mb: int = 100
    max_video_seconds: int = 120

    # Provider that charges plan purchases; "mock" approves every payment without charging.
    payment_provider: str = "mock"

    cors_origins: str = (
        "http://localhost:3000,http://127.0.0.1:3000,"
        "http://localhost:3001,http://127.0.0.1:3001,"
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:4173,http://127.0.0.1:4173"
    )

    jwt_issuer: str = "rehab-ai"
    jwt_audience: str = "rehab-ai-api"
    refresh_token_expire_days: int = 14
    # A session can be renewed only until this many days after login.
    refresh_token_max_days: int = 30
    # A refresh token that was just rotated may still arrive from a parallel request
    # (two tabs, a double fetch). Within this window it is not treated as theft.
    refresh_reuse_grace_seconds: int = 10
    refresh_cookie_name: str = "rehab_refresh"
    # The refresh cookie is Secure by default; plain-HTTP local runs turn this off.
    cookie_secure: bool = True

    login_max_failures: int = 5
    login_max_failures_per_email: int = 20
    login_max_attempts_per_ip: int = 60
    login_window_seconds: int = 900
    register_max_per_ip: int = 10
    register_window_seconds: int = 3600
    # Emails with a link (confirmation, password reset): one per address a minute, a few an
    # hour, and a cap per IP so nobody can flood other people's inboxes from our address.
    auth_email_cooldown_seconds: int = 60
    # Sign-up: a 6-digit code by email proves the address before the account exists.
    sign_up_code_ttl_minutes: int = 15
    sign_up_code_max_attempts: int = 5
    sign_up_token_minutes: int = 30
    sign_up_verify_max_per_ip_per_hour: int = 60
    auth_email_max_per_hour: int = 5
    auth_email_max_per_ip_per_hour: int = 20
    refresh_max_per_ip: int = 120
    refresh_window_seconds: int = 900

    frontend_url: str = "http://localhost:3000"
    email_delivery: str = "console"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from_email: str = "no-reply@localhost"
    smtp_use_tls: bool = True

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def refresh_cookie_path(self) -> str:
        return f"{self.api_v1_prefix}/auth"

    @model_validator(mode="after")
    def reject_placeholder_secret_in_production(self) -> "Settings":
        if self.environment == "production" and self.secret_key.startswith(
            PLACEHOLDER_SECRET_PREFIXES
        ):
            raise ValueError("SECRET_KEY is a placeholder; set a random secret for production")
        return self

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
