"""Create a playable demo on the first start of an opted-in local database."""

from pathlib import Path
from uuid import UUID

from sqlalchemy import select, text

from app.core.config import BACKEND_DIR, settings
from app.core.roles import Role
from app.core.security import create_sign_up_token, hash_password, password_problem
from app.core.timezones import app_today
from app.db.session import SessionLocal
from app.models import Assignment, Exercise, Patient, User
from app.schemas.auth import RegisterRequest
from app.schemas.body_part import BodyPart
from app.services import storage
from app.services.exercise import current_version

DEMO_DOCTOR_ID = UUID("2687d31b-dd93-4777-983e-561ef4d1a9c7")
DEMO_VIDEO_KEY_STEM = f"videos/{DEMO_DOCTOR_ID}/c306c013d980401eb147650f00a92898"
DEMO_VIDEO_DIR = BACKEND_DIR / "demo"


def _local_demo_video(filename: str) -> tuple[Path, str] | None:
    """The demo video and its type, or None when there is no such file: videos are not kept in
    git, so a fresh clone starts without one."""
    directory = DEMO_VIDEO_DIR.resolve()
    path = (directory / filename).resolve()
    if not path.is_relative_to(directory):
        raise ValueError("DEMO_VIDEO_FILE must be a file inside DEMO_VIDEO_DIR.")
    if not path.is_file():
        return None

    suffix = path.suffix.lower().removeprefix(".")
    content_type = next(
        (kind for kind, extension in storage.ALLOWED_CONTENT_TYPES.items() if extension == suffix),
        None,
    )
    if content_type is None:
        raise ValueError("The demo video must be an MP4, MOV or WebM file.")

    size = path.stat().st_size
    if size == 0:
        raise ValueError("The demo video file is empty.")
    if size > storage.max_video_bytes():
        raise ValueError("The demo video exceeds MAX_VIDEO_MB.")
    return path, content_type


def _demo_user(email: str, first_name: str, last_name: str, role: Role) -> User:
    account = RegisterRequest(
        email=email,
        # The demo addresses are examples nobody can open, so they are confirmed by the seed.
        email_token=create_sign_up_token(email.strip().lower()),
        first_name=first_name,
        last_name=last_name,
        role=role.value,
        password=settings.demo_password.get_secret_value(),
    )
    problem = password_problem(account.password, account.email)
    if problem:
        raise ValueError(f"DEMO_PASSWORD: {problem}")
    return User(
        email=account.email,
        first_name=account.first_name,
        last_name=account.last_name,
        role=account.role,
        password_hash=hash_password(account.password),
        # Demo accounts are ready to use: nobody can open their (example) mailbox.
        email_confirmed=True,
    )


def main() -> None:
    if settings.environment != "local" or not settings.seed_demo_data:
        return

    filename = settings.demo_video_file.strip()
    if not filename:
        return

    with SessionLocal.begin() as db:
        # Serialize the empty-database check with other startup attempts and registrations.
        db.execute(text("LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE"))
        if db.scalar(select(User.id).limit(1)) is not None:
            return

        doctor = _demo_user(settings.demo_doctor_email, "Олена", "Коваль", Role.THERAPIST)
        doctor.id = DEMO_DOCTOR_ID
        patient_user = _demo_user(settings.demo_patient_email, "Андрій", "Мельник", Role.PATIENT)
        if doctor.email == patient_user.email:
            raise ValueError("DEMO_DOCTOR_EMAIL and DEMO_PATIENT_EMAIL must be different")

        video = _local_demo_video(filename)
        video_key = None
        if video is not None:
            video_key = f"{DEMO_VIDEO_KEY_STEM}.{storage.ALLOWED_CONTENT_TYPES[video[1]]}"
        else:
            print(
                f"WARNING: no file {filename!r} in DEMO_VIDEO_DIR, so the demo exercise has no "
                "reference video. Upload one as the demo doctor."
            )
        patient = Patient(user=patient_user, therapists=[doctor])
        exercise = Exercise(
            name="Демонстраційна вправа",
            creator=doctor,
            reference_video_key=video_key,
            # The default demo video is a squat filmed from the right side: the left leg is
            # mostly hidden, so judging both legs would ask every side-view recording to be
            # re-recorded.
            body_parts=[BodyPart.right_leg.value],
        )
        db.add_all([patient, exercise])
        db.flush()
        db.add(
            Assignment(
                patient=patient,
                exercise=exercise,
                exercise_version=current_version(db, exercise),
                therapist=doctor,
                starts_on=app_today(),
                weekdays=list(range(7)),
                duration_weeks=4,
                repetitions=3,
            )
        )
        db.flush()
        # Commit only once the video exists. A retry uses the same object key.
        if video is not None:
            path, content_type = video
            with path.open("rb") as content:
                storage.upload_video(video_key, content, content_type)


if __name__ == "__main__":
    main()
