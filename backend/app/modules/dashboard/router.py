"""All dashboard numbers in one request.

The dashboard used to build its figures from the list endpoints - one
request per lead status, per invoice status and two per user - which meant
30+ requests and well over a hundred SQL queries every time it opened.
Here each section is one grouped COUNT query, and a section is only
filled in when the caller's permissions allow it (same rules and the same
data scope as the list endpoints).
"""

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.common.access import DataScope, get_data_scope
from app.common.dependencies import get_db
from app.common.scope import user_permissions
from app.common.types import CurrentUser
from app.modules.deal_statuses.model import DealStatus
from app.modules.deals.model import Deal
from app.modules.deals.repository import scope_filter
from app.modules.invoices.model import Invoice
from app.modules.leads.model import Lead, LeadStatus
from app.modules.users.model import User

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


def _with_counts(statuses, counts: dict[int, int]) -> list[dict]:
    return [
        {
            "id": status.id,
            "name": status.name,
            "code": status.code,
            "count": counts.get(status.id, 0),
        }
        for status in statuses
    ]


async def _lead_section(db: AsyncSession, scope: DataScope) -> dict:
    filters = [Lead.is_deleted.is_(False)]
    company_ids = scope.lead_company_ids()

    if company_ids is not None:
        filters.append(Lead.company_id.in_(company_ids))

    rows = await db.execute(
        select(Lead.status_id, func.count())
        .where(*filters)
        .group_by(Lead.status_id)
    )
    counts = {status_id: count for status_id, count in rows.all()}

    statuses = (
        await db.execute(select(LeadStatus).order_by(LeadStatus.id))
    ).scalars().all()

    return {
        "total": sum(counts.values()),
        "by_status": _with_counts(statuses, counts),
    }


async def _deal_section(
    db: AsyncSession,
    scope: DataScope,
    user_id: int,
) -> dict:
    visible = scope_filter(scope)

    # One pass over the visible deals: a count per (status, assignee).
    query = select(
        Deal.deal_status_id,
        Deal.assigned_to,
        func.count(),
    ).group_by(Deal.deal_status_id, Deal.assigned_to)

    if visible is not None:
        query = query.where(visible)

    by_status: dict[int, int] = {}
    mine: dict[int, int] = {}
    by_assignee: dict[int, dict[int, int]] = {}

    for status_id, assigned_to, count in (await db.execute(query)).all():
        by_status[status_id] = by_status.get(status_id, 0) + count

        if assigned_to is None:
            continue

        person = by_assignee.setdefault(assigned_to, {})
        person[status_id] = person.get(status_id, 0) + count

        if assigned_to == user_id:
            mine[status_id] = mine.get(status_id, 0) + count

    statuses = (
        await db.execute(select(DealStatus).order_by(DealStatus.id))
    ).scalars().all()

    names: dict[int, tuple[str, str]] = {}

    if by_assignee:
        rows = await db.execute(
            select(User.id, User.first_name, User.last_name).where(
                User.id.in_(by_assignee.keys())
            )
        )
        names = {
            row.id: (row.first_name or "", row.last_name or "")
            for row in rows.all()
        }

    return {
        "total": sum(by_status.values()),
        "by_status": _with_counts(statuses, by_status),
        "mine_total": sum(mine.values()),
        "mine_by_status": _with_counts(statuses, mine),
        "by_assignee": [
            {
                "user_id": assignee_id,
                "first_name": names.get(assignee_id, ("", ""))[0],
                "last_name": names.get(assignee_id, ("", ""))[1],
                "total": sum(per_status.values()),
                "by_status": per_status,
            }
            for assignee_id, per_status in by_assignee.items()
        ],
    }


async def _invoice_section(db: AsyncSession, company_id: int | None) -> dict:
    rows = await db.execute(
        select(Invoice.status, func.count())
        .where(
            Invoice.company_id == company_id,
            Invoice.is_deleted.is_(False),
        )
        .group_by(Invoice.status)
    )
    counts = {int(status): count for status, count in rows.all()}

    return {
        "total": sum(counts.values()),
        "by_status": counts,
    }


@router.get("/summary")
async def get_dashboard_summary(
    current_user: CurrentUser,
    scope: DataScope = Depends(get_data_scope),
    db: AsyncSession = Depends(get_db),
):
    permissions = user_permissions(current_user)

    return {
        "leads": (
            await _lead_section(db, scope)
            if "leads.view" in permissions
            else None
        ),
        "deals": (
            await _deal_section(db, scope, current_user.id)
            if "deals.view" in permissions
            else None
        ),
        "invoices": (
            await _invoice_section(db, current_user.company_id)
            if "invoices.view" in permissions
            else None
        ),
    }
