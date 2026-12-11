"""keep the joint positions of the session video for drawing the analysis over it

Revision ID: 0016
Revises: 0015
Create Date: 2026-12-10 12:00:00
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0016"
down_revision: str | Sequence[str] | None = "0015"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("sessions", sa.Column("pose_track", sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column("sessions", "pose_track")
