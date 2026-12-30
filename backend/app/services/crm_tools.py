"""Function tools the AI assistant can call to query the CRM.

Each tool runs a real, filtered SQL query and returns a small JSON-friendly
dict.  The model decides which to call and with what arguments; the agent
loop in ``openai_service`` executes them and feeds the results back.

Queries are global (no company scoping) because ``/ask-ai`` is
unauthenticated - see the note in ``crm_context``.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from sqlalchemy import and_, func, or_, select

import app.db.models  # noqa: F401  (registers every mapper before we query)
from app.common.constants.invoice import InvoiceStatus
from app.db.session import AsyncSessionFactory
from app.modules.companies.model import Company
from app.modules.deal_statuses.model import DealStatus
from app.modules.deals.model import Deal
from app.modules.employee_salaries.model import EmployeeSalary
from app.modules.invoices.model import Invoice
from app.modules.leads.model import Lead, LeadStatus
from app.modules.roles.model import Role
from app.modules.salary_structures.model import SalaryStructure
from app.modules.users.model import User
from app.services.crm_context import (
    _SALARY_STATUS,
    _full_name,
    gather_stats,
)

logger = logging.getLogger(__name__)

DEFAULT_LIMIT = 20
MAX_LIMIT = 100

# Given to the model on every request.  Keep names/descriptions tight - the
# model picks tools from these alone.
TOOL_SPECS: list[dict] = [
    {
        "type": "function",
        "name": "get_crm_summary",
        "description": (
            "High-level CRM totals: deal counts (total/active/won/lost/this "
            "month), lead counts (total/converted/this month), invoice counts "
            "and total invoiced amount, active user and company counts, and "
            "attendance marked today. Call this for 'how many' questions."
        ),
        "parameters": {
            "type": "object",
            "properties": {},
            "additionalProperties": False,
        },
    },
    {
        "type": "function",
        "name": "query_deals",
        "description": (
            "List deals, newest first, with optional filters. Returns title, "
            "client, status, budget and assignee."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "status": {
                    "type": "string",
                    "description": "Match deal status name, e.g. 'won', 'in queue'.",
                },
                "client": {
                    "type": "string",
                    "description": "Match client name (substring).",
                },
                "assignee": {
                    "type": "string",
                    "description": "Match the assigned user's name (substring).",
                },
                "limit": {"type": "integer", "minimum": 1, "maximum": MAX_LIMIT},
            },
            "additionalProperties": False,
        },
    },
    {
        "type": "function",
        "name": "query_leads",
        "description": (
            "List leads, newest first, with optional filters. Returns name, "
            "email, phone, status, source, type and converted flag."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "status": {"type": "string", "description": "Match lead status name."},
                "source": {"type": "string", "description": "Match lead source."},
                "converted": {
                    "type": "boolean",
                    "description": "Only converted (true) or only not converted (false).",
                },
                "search": {
                    "type": "string",
                    "description": "Match against lead name or email (substring).",
                },
                "limit": {"type": "integer", "minimum": 1, "maximum": MAX_LIMIT},
            },
            "additionalProperties": False,
        },
    },
    {
        "type": "function",
        "name": "query_invoices",
        "description": (
            "List invoices, newest first, with optional filters. Returns "
            "number, customer, amount, status and dates."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "status": {
                    "type": "string",
                    "description": "Match status: draft, issued, partially paid, paid, cancelled.",
                },
                "customer": {
                    "type": "string",
                    "description": "Match customer name (substring).",
                },
                "overdue": {
                    "type": "boolean",
                    "description": "Only invoices past their due date and not fully paid.",
                },
                "limit": {"type": "integer", "minimum": 1, "maximum": MAX_LIMIT},
            },
            "additionalProperties": False,
        },
    },
    {
        "type": "function",
        "name": "query_employees",
        "description": (
            "List employee salary records with structure, basic and gross "
            "salary, effective dates and status. Use for pay questions."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "name": {
                    "type": "string",
                    "description": "Match employee name (substring).",
                },
                "active_only": {
                    "type": "boolean",
                    "description": "Only currently active salary records.",
                },
                "limit": {"type": "integer", "minimum": 1, "maximum": MAX_LIMIT},
            },
            "additionalProperties": False,
        },
    },
    {
        "type": "function",
        "name": "list_team",
        "description": (
            "List all active users (name, email, phone, role, active flag) "
            "and all companies."
        ),
        "parameters": {
            "type": "object",
            "properties": {},
            "additionalProperties": False,
        },
    },
]

TOOL_NAMES = {spec["name"] for spec in TOOL_SPECS}


def _limit(value) -> int:
    try:
        return max(1, min(int(value), MAX_LIMIT))
    except (TypeError, ValueError):
        return DEFAULT_LIMIT


def _like(column, value):
    return column.ilike(f"%{value.strip()}%")


def _packed(rows: list[dict], total: int, limit: int) -> dict:
    return {
        "count": total,
        "returned": len(rows),
        "truncated": total > len(rows) or total > limit,
        "items": rows,
    }


async def execute_tool(name: str, args: dict) -> dict:
    """Run one tool call and return its result dict."""

    if name not in TOOL_NAMES:
        return {"error": f"unknown tool '{name}'"}

    try:
        handler = _HANDLERS[name]
        return await handler(args or {})
    except Exception as exc:  # pragma: no cover - defensive
        logger.exception("CRM tool %s failed", name)
        return {"error": f"{name} failed: {exc}"}


async def _get_crm_summary(_: dict) -> dict:
    stats = await gather_stats()
    return {
        "as_of": stats["as_of"],
        "deals": {
            k: stats["deals"][k]
            for k in ("total", "active", "won", "lost", "created_this_month")
        },
        "deals_by_status": stats["deals"]["by_status"],
        "leads": stats["leads"]
        and {
            k: stats["leads"][k]
            for k in ("total", "converted", "created_this_month")
        },
        "invoices": {
            k: stats["invoices"][k]
            for k in ("total", "unpaid_or_partial", "invoiced_amount_total")
        },
        "active_users": stats["users"]["active"],
        "companies": stats["companies"]["total"],
        "attendance_marked_today": stats["attendance"]["marked_today"],
    }


async def _query_deals(args: dict) -> dict:
    limit = _limit(args.get("limit"))

    filters = []
    if args.get("status"):
        filters.append(_like(DealStatus.name, args["status"]))
    if args.get("client"):
        filters.append(_like(Deal.client_name, args["client"]))
    if args.get("assignee"):
        filters.append(
            _like(func.concat(User.first_name, " ", User.last_name), args["assignee"])
        )

    base = (
        select(
            Deal.title,
            Deal.client_name,
            DealStatus.name.label("status"),
            Deal.budget,
            User.first_name,
            User.last_name,
        )
        .join(DealStatus, Deal.deal_status_id == DealStatus.id)
        .join(User, Deal.assigned_to == User.id, isouter=True)
        .where(and_(*filters) if filters else True)
    )

    async with AsyncSessionFactory() as db:
        total = await db.scalar(
            select(func.count()).select_from(base.order_by(None).subquery())
        )
        rows = (
            await db.execute(base.order_by(Deal.created_at.desc()).limit(limit))
        ).all()

    items = [
        {
            "title": title,
            "client": client,
            "status": status,
            "budget": budget,
            "assignee": _full_name(first, last) if first else None,
        }
        for title, client, status, budget, first, last in rows
    ]
    return _packed(items, total or 0, limit)


async def _query_leads(args: dict) -> dict:
    limit = _limit(args.get("limit"))

    filters = [Lead.is_deleted.is_(False)]
    if args.get("status"):
        filters.append(_like(LeadStatus.name, args["status"]))
    if args.get("source"):
        filters.append(_like(Lead.source, args["source"]))
    if isinstance(args.get("converted"), bool):
        filters.append(Lead.is_converted.is_(args["converted"]))
    if args.get("search"):
        term = f"%{args['search'].strip()}%"
        filters.append(
            or_(Lead.first_name.ilike(term), Lead.email.ilike(term))
        )

    base = (
        select(
            Lead.first_name,
            Lead.email,
            Lead.phone,
            LeadStatus.name.label("status"),
            Lead.source,
            Lead.lead_type,
            Lead.is_converted,
        )
        .join(LeadStatus, Lead.status_id == LeadStatus.id, isouter=True)
        .where(and_(*filters))
    )

    async with AsyncSessionFactory() as db:
        total = await db.scalar(
            select(func.count()).select_from(base.order_by(None).subquery())
        )
        rows = (
            await db.execute(base.order_by(Lead.created_at.desc()).limit(limit))
        ).all()

    items = [
        {
            "name": _full_name(first),
            "email": email,
            "phone": phone,
            "status": status,
            "source": source,
            "type": lead_type,
            "converted": bool(converted),
        }
        for first, email, phone, status, source, lead_type, converted in rows
    ]
    return _packed(items, total or 0, limit)


async def _query_invoices(args: dict) -> dict:
    limit = _limit(args.get("limit"))
    today = datetime.now(timezone.utc).date()

    filters = [Invoice.is_deleted.is_(False)]
    if args.get("status"):
        wanted = args["status"].strip().lower()
        status_ints = [
            value
            for value, label in InvoiceStatus.LABELS.items()
            if wanted in label.lower()
        ]
        filters.append(
            Invoice.status.in_(status_ints) if status_ints else Invoice.status.is_(None)
        )
    if args.get("customer"):
        filters.append(_like(Invoice.customer_name, args["customer"]))
    if args.get("overdue") is True:
        filters.append(
            and_(
                Invoice.due_date.is_not(None),
                Invoice.due_date < today,
                Invoice.status.in_(
                    [InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID]
                ),
            )
        )

    base = select(
        Invoice.invoice_number,
        Invoice.customer_name,
        Invoice.grand_total,
        Invoice.status,
        Invoice.invoice_date,
        Invoice.due_date,
    ).where(and_(*filters))

    async with AsyncSessionFactory() as db:
        total = await db.scalar(
            select(func.count()).select_from(base.order_by(None).subquery())
        )
        rows = (
            await db.execute(
                base.order_by(Invoice.invoice_date.desc()).limit(limit)
            )
        ).all()

    items = [
        {
            "number": number,
            "customer": customer,
            "amount": float(amount or 0),
            "status": InvoiceStatus.LABELS.get(status, str(status)),
            "invoice_date": inv_date.isoformat() if inv_date else None,
            "due_date": due.isoformat() if due else None,
        }
        for number, customer, amount, status, inv_date, due in rows
    ]
    return _packed(items, total or 0, limit)


async def _query_employees(args: dict) -> dict:
    limit = _limit(args.get("limit"))

    filters = [EmployeeSalary.is_deleted.is_(False)]
    if args.get("name"):
        filters.append(
            _like(func.concat(User.first_name, " ", User.last_name), args["name"])
        )
    if args.get("active_only") is True:
        filters.append(EmployeeSalary.status == 1)

    base = (
        select(
            User.first_name,
            User.last_name,
            User.email,
            SalaryStructure.name.label("structure"),
            EmployeeSalary.basic_salary,
            EmployeeSalary.gross_salary,
            EmployeeSalary.effective_from,
            EmployeeSalary.effective_to,
            EmployeeSalary.status,
            EmployeeSalary.remarks,
        )
        .join(User, EmployeeSalary.user_id == User.id)
        .join(
            SalaryStructure,
            EmployeeSalary.salary_structure_id == SalaryStructure.id,
        )
        .where(and_(*filters))
    )

    async with AsyncSessionFactory() as db:
        total = await db.scalar(
            select(func.count()).select_from(base.order_by(None).subquery())
        )
        rows = (
            await db.execute(
                base.order_by(
                    User.first_name, EmployeeSalary.effective_from.desc()
                ).limit(limit)
            )
        ).all()

    items = [
        {
            "name": _full_name(first, last),
            "email": email,
            "structure": structure,
            "basic_salary": float(basic or 0),
            "gross_salary": float(gross) if gross is not None else None,
            "effective_from": eff_from.isoformat() if eff_from else None,
            "effective_to": eff_to.isoformat() if eff_to else None,
            "status": _SALARY_STATUS.get(status, str(status)),
            "remarks": remarks,
        }
        for (
            first,
            last,
            email,
            structure,
            basic,
            gross,
            eff_from,
            eff_to,
            status,
            remarks,
        ) in rows
    ]
    return _packed(items, total or 0, limit)


async def _list_team(_: dict) -> dict:
    async with AsyncSessionFactory() as db:
        user_rows = (
            await db.execute(
                select(
                    User.first_name,
                    User.last_name,
                    User.email,
                    User.phone,
                    Role.name,
                    User.is_active,
                )
                .join(Role, User.role_id == Role.id, isouter=True)
                .where(User.is_deleted.is_(False))
                .order_by(User.first_name)
            )
        ).all()
        company_rows = (
            await db.execute(
                select(Company.name, Company.is_active)
                .where(Company.is_deleted.is_(False))
                .order_by(Company.name)
            )
        ).all()

    return {
        "users": [
            {
                "name": _full_name(first, last),
                "email": email,
                "phone": phone,
                "role": role,
                "active": bool(is_active),
            }
            for first, last, email, phone, role, is_active in user_rows
        ],
        "companies": [
            {"name": name, "active": bool(is_active)}
            for name, is_active in company_rows
        ],
    }


_HANDLERS = {
    "get_crm_summary": _get_crm_summary,
    "query_deals": _query_deals,
    "query_leads": _query_leads,
    "query_invoices": _query_invoices,
    "query_employees": _query_employees,
    "list_team": _list_team,
}
