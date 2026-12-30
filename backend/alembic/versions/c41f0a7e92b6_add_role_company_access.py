"""add role company access

Revision ID: c41f0a7e92b6
Revises: 9b7d2e4c1a35
Create Date: 2026-12-30 16:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c41f0a7e92b6'
down_revision: Union[str, Sequence[str], None] = '9b7d2e4c1a35'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'role_company_access',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('role_id', sa.Integer(), nullable=False),
        sa.Column('company_id', sa.Integer(), nullable=False),
        sa.Column('can_view_leads', sa.Boolean(), server_default='false', nullable=False),
        sa.Column('deals_access', sa.SmallInteger(), server_default='0', nullable=False),
        sa.Column('can_view_queue', sa.Boolean(), server_default='false', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['role_id'], ['roles.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['company_id'], ['companies.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('role_id', 'company_id', name='uq_role_company_access_role_company'),
    )
    op.create_index(op.f('ix_role_company_access_id'), 'role_company_access', ['id'], unique=False)
    op.create_index(op.f('ix_role_company_access_role_id'), 'role_company_access', ['role_id'], unique=False)
    op.create_index(op.f('ix_role_company_access_company_id'), 'role_company_access', ['company_id'], unique=False)

    # Keep what people can see today.  Until now a user saw the leads and
    # deals of their own company, as far as their role's permissions went;
    # give each role the same access to the companies its users belong to.
    op.execute(
        """
        INSERT INTO role_company_access
            (role_id, company_id, can_view_leads, deals_access, can_view_queue)
        SELECT DISTINCT
            u.role_id,
            u.company_id,
            EXISTS (
                SELECT 1 FROM role_permissions rp
                JOIN permissions p ON p.id = rp.permission_id
                WHERE rp.role_id = u.role_id AND p.name = 'leads.view'
            ),
            CASE
                WHEN EXISTS (
                    SELECT 1 FROM role_permissions rp
                    JOIN permissions p ON p.id = rp.permission_id
                    WHERE rp.role_id = u.role_id AND p.name = 'deals.view'
                ) THEN 2
                WHEN EXISTS (
                    SELECT 1 FROM role_permissions rp
                    JOIN permissions p ON p.id = rp.permission_id
                    WHERE rp.role_id = u.role_id AND p.name = 'deals.view_assigned'
                ) THEN 1
                ELSE 0
            END,
            false
        FROM users u
        WHERE u.role_id IS NOT NULL
          AND u.company_id IS NOT NULL
          AND u.is_deleted = false
        """
    )

    # "Only my deals" is now a per-company setting on the role, so the old
    # permission becomes plain deals.view.
    op.execute(
        """
        INSERT INTO role_permissions (role_id, permission_id)
        SELECT rp.role_id, pv.id
        FROM role_permissions rp
        JOIN permissions pa ON pa.id = rp.permission_id AND pa.name = 'deals.view_assigned'
        JOIN permissions pv ON pv.name = 'deals.view'
        WHERE NOT EXISTS (
            SELECT 1 FROM role_permissions x
            WHERE x.role_id = rp.role_id AND x.permission_id = pv.id
        )
        """
    )
    op.execute(
        """
        DELETE FROM role_permissions
        WHERE permission_id IN (
            SELECT id FROM permissions WHERE name = 'deals.view_assigned'
        )
        """
    )
    op.execute("DELETE FROM permissions WHERE name = 'deals.view_assigned'")


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_role_company_access_company_id'), table_name='role_company_access')
    op.drop_index(op.f('ix_role_company_access_role_id'), table_name='role_company_access')
    op.drop_index(op.f('ix_role_company_access_id'), table_name='role_company_access')
    op.drop_table('role_company_access')
