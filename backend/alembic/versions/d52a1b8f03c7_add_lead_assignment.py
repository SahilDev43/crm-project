"""add lead assignment rules and automatic deals

Revision ID: d52a1b8f03c7
Revises: c41f0a7e92b6
Create Date: 2026-12-30

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "d52a1b8f03c7"
down_revision: Union[str, None] = "c41f0a7e92b6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "lead_assignment_rules",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "company_id",
            sa.Integer(),
            sa.ForeignKey("companies.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("day_of_week", sa.SmallInteger(), nullable=False),
        sa.Column("start_time", sa.Time(), nullable=False),
        sa.Column("end_time", sa.Time(), nullable=False),
        sa.Column(
            "is_active",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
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
        sa.CheckConstraint(
            "day_of_week between 1 and 7",
            name="ck_lead_assignment_rules_day",
        ),
    )
    op.create_index(
        "ix_lead_assignment_rules_id", "lead_assignment_rules", ["id"]
    )
    op.create_index(
        "ix_lead_assignment_rules_company_id",
        "lead_assignment_rules",
        ["company_id"],
    )
    op.create_index(
        "ix_lead_assignment_rules_user_id",
        "lead_assignment_rules",
        ["user_id"],
    )

    op.create_table(
        "lead_assignment_settings",
        sa.Column(
            "company_id",
            sa.Integer(),
            sa.ForeignKey("companies.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "auto_create_deals",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
        sa.Column(
            "default_assignee_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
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
    )

    # Deals made automatically from a website lead have no creator.
    op.alter_column(
        "deals", "created_by", existing_type=sa.Integer(), nullable=True
    )


def downgrade() -> None:
    # Automatic deals have no creator; they cannot be kept once the
    # column is required again, so their creator becomes the assignee
    # where there is one and the remaining ones block the downgrade.
    op.execute(
        "UPDATE deals SET created_by = assigned_to "
        "WHERE created_by IS NULL AND assigned_to IS NOT NULL"
    )
    op.alter_column(
        "deals", "created_by", existing_type=sa.Integer(), nullable=False
    )
    op.drop_table("lead_assignment_settings")
    op.drop_table("lead_assignment_rules")
