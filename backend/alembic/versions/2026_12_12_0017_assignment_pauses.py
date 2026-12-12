"""pause assignments while a patient is archived, remember when one was cancelled

Revision ID: 0017
Revises: 0016
Create Date: 2026-12-12 12:00:00
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0017"
down_revision: str | Sequence[str] | None = "0016"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("assignments", sa.Column("paused_on", sa.Date(), nullable=True))
    op.add_column(
        "assignments",
        sa.Column("pauses", sa.JSON(), server_default=sa.text("'[]'"), nullable=False),
    )
    op.add_column("assignments", sa.Column("cancelled_on", sa.Date(), nullable=True))
    # When older assignments were cancelled was never stored. Count their plan up to the last
    # completed session, so the days after it stop looking like missed sessions.
    op.execute(
        """
        UPDATE assignments
        SET cancelled_on = COALESCE(
            (
                SELECT (MAX(sessions.completed_at) AT TIME ZONE 'Europe/Kyiv')::date + 1
                FROM sessions
                WHERE sessions.assignment_id = assignments.id
            ),
            assignments.starts_on
        )
        WHERE assignments.status = 'cancelled'
        """
    )


def downgrade() -> None:
    op.drop_column("assignments", "cancelled_on")
    op.drop_column("assignments", "pauses")
    op.drop_column("assignments", "paused_on")
