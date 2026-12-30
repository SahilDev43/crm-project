"""add user permission overrides

Revision ID: a85e1f3c69b4
Revises: f74d0e2b58a3
Create Date: 2026-12-30

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "a85e1f3c69b4"
down_revision: Union[str, None] = "f74d0e2b58a3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "user_permission_overrides",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "permission_id",
            sa.Integer(),
            sa.ForeignKey("permissions.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("granted", sa.Boolean(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.UniqueConstraint(
            "user_id", "permission_id", name="uq_user_permission_override"
        ),
    )
    op.create_index(
        "ix_user_permission_overrides_id", "user_permission_overrides", ["id"]
    )
    op.create_index(
        "ix_user_permission_overrides_user_id",
        "user_permission_overrides",
        ["user_id"],
    )


def downgrade() -> None:
    op.drop_table("user_permission_overrides")
