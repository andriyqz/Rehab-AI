import uuid
from datetime import date

from sqlalchemy import CheckConstraint, Date, ForeignKey, Integer, String, JSON, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.statuses import AssignmentStatus
from app.db.base import Base


class Assignment(Base):
    __tablename__ = "assignments"
    __table_args__ = (
        CheckConstraint(
            "repetitions BETWEEN 1 AND 500",
            name="ck_assignments_repetitions_range",
        ),
        CheckConstraint(
            "duration_weeks > 0",
            name="ck_assignments_duration_weeks_positive",
        )
    )

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True,
        default=uuid.uuid4,
    )
    patient_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("patients.id"),
        nullable=False,
        index=True,
    )
    exercise_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("exercises.id"),
        nullable=False,
        index=True,
    )
    # The version of the exercise this assignment is scored against (see ExerciseVersion).
    exercise_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("exercise_versions.id"),
        nullable=False,
        index=True,
    )
    therapist_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id"),
        nullable=True,
        index=True,
    )

    duration_weeks: Mapped[int] = mapped_column(Integer, nullable=False)

    repetitions: Mapped[int] = mapped_column(Integer, nullable=False)

    starts_on: Mapped[date] = mapped_column(Date, nullable=False)

    weekdays: Mapped[list[int]] = mapped_column(JSON, nullable=False)

    status: Mapped[str] = mapped_column(
        String(20),
        default=AssignmentStatus.ACTIVE.value,
        nullable=False,
    )

    # Set while the therapist has the patient archived: the plan stands still from this day
    # and goes on when the patient is restored.
    paused_on: Mapped[date | None] = mapped_column(Date, nullable=True)
    # Earlier pauses as ["2026-12-01", "2026-12-08"]: first day paused, day the plan went on.
    pauses: Mapped[list[list[str]]] = mapped_column(
        JSON,
        default=list,
        server_default=text("'[]'"),
        nullable=False,
    )
    # From this day on the plan no longer asks for sessions.
    cancelled_on: Mapped[date | None] = mapped_column(Date, nullable=True)

    patient = relationship("Patient", back_populates="assignments")
    exercise = relationship("Exercise", back_populates="assignments")
    exercise_version = relationship("ExerciseVersion")
    therapist = relationship("User", foreign_keys=[therapist_id])
    sessions = relationship("TrainingSession", back_populates="assignment")

    @property
    def exercise_name(self) -> str:
        return self.exercise.name
