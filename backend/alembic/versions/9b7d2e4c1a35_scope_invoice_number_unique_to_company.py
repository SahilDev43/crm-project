"""scope invoice number uniqueness to the company

Revision ID: 9b7d2e4c1a35
Revises: 5565c5850392
Create Date: 2026-12-30 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = '9b7d2e4c1a35'
down_revision: Union[str, Sequence[str], None] = '5565c5850392'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Each company numbers its own invoices, so INV-2026-0001 can exist once
    # per company. The old index made the number unique across all companies.
    op.drop_index(op.f('ix_invoices_invoice_number'), table_name='invoices')
    op.create_index(op.f('ix_invoices_invoice_number'), 'invoices', ['invoice_number'], unique=False)
    op.create_unique_constraint(
        'uq_invoices_company_invoice_number',
        'invoices',
        ['company_id', 'invoice_number'],
    )


def downgrade() -> None:
    """Downgrade schema."""
    # Fails if two companies already share an invoice number; renumber those
    # invoices first.
    op.drop_constraint('uq_invoices_company_invoice_number', 'invoices', type_='unique')
    op.drop_index(op.f('ix_invoices_invoice_number'), table_name='invoices')
    op.create_index(op.f('ix_invoices_invoice_number'), 'invoices', ['invoice_number'], unique=True)
