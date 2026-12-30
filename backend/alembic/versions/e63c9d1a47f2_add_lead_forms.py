"""add lead forms

Revision ID: e63c9d1a47f2
Revises: d52a1b8f03c7
Create Date: 2026-12-30

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "e63c9d1a47f2"
down_revision: Union[str, None] = "d52a1b8f03c7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "lead_forms",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "company_id",
            sa.Integer(),
            sa.ForeignKey("companies.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(150), nullable=False),
        sa.Column("public_key", sa.String(64), nullable=False),
        sa.Column("title", sa.String(200), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("fields", sa.JSON(), nullable=False),
        sa.Column("submit_label", sa.String(80), nullable=False),
        sa.Column("success_message", sa.String(500), nullable=False),
        sa.Column("redirect_url", sa.String(500), nullable=True),
        sa.Column("accent_color", sa.String(9), nullable=False),
        sa.Column("tag", sa.String(100), nullable=True),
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
    )
    op.create_index("ix_lead_forms_id", "lead_forms", ["id"])
    op.create_index("ix_lead_forms_company_id", "lead_forms", ["company_id"])
    op.create_index(
        "ix_lead_forms_public_key", "lead_forms", ["public_key"], unique=True
    )

    # Which form a lead came through; empty for leads sent by API key.
    op.add_column(
        "leads",
        sa.Column(
            "form_id",
            sa.Integer(),
            sa.ForeignKey("lead_forms.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    op.create_index("ix_leads_form_id", "leads", ["form_id"])


def downgrade() -> None:
    op.drop_index("ix_leads_form_id", table_name="leads")
    op.drop_column("leads", "form_id")
    op.drop_table("lead_forms")
