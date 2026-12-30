"""Live CRM figures for the AI assistant.

The ``/ask-ai`` chatbot has no knowledge of the database on its own.  This
module runs a handful of cheap aggregate queries and turns them into a
compact snapshot that is either handed to the model as context or used to
answer common "how many ..." questions directly, without the model.

The queries are global (not scoped to a company) because the endpoint is
unauthenticated; add user scoping here once it requires a login.
"""

from __future__ import annotations

import logging
import re
from datetime import datetime, timezone

from sqlalchemy import func, select

import app.db.models  # noqa: F401  (registers every mapper before we query)
from app.common.constants.invoice import InvoiceStatus
from app.db.session import AsyncSessionFactory
from app.modules.attendance.model import Attendance
from app.modules.companies.model import Company
from app.modules.deal_statuses.model import DealStatus
from app.modules.deals.model import Deal
from app.modules.employee_salaries.model import EmployeeSalary
from app.modules.invoices.model import Invoice
from app.modules.leads.model import Lead, LeadStatus
from app.modules.roles.model import Role
from app.modules.salary_structures.model import SalaryStructure
from app.modules.users.model import User

logger = logging.getLogger(__name__)

_COUNT_WORDS = ("how many", "count", "number of", "total", "how much")

# How many rows of each list to hand the model.  Counts stay exact even when
# a list is truncated; this only bounds the context size.
DETAIL_LIMIT = 40

_SALARY_STATUS = {1: "Active", 2: "Inactive"}


def _money(value) -> str:
    return f"{float(value or 0):,.2f}"


def _full_name(first: str | None, last: str | None = None) -> str:
    return " ".join(part for part in (first, last) if part).strip() or "(unnamed)"


def _n(count: int, singular: str, plural: str | None = None) -> str:
    """'1 deal' / '3 deals' - keep the direct answers grammatical."""

    word = singular if count == 1 else (plural or singular + "s")
    return f"{count} {word}"


def _are(count: int) -> str:
    return "is" if count == 1 else "are"


def _was(count: int) -> str:
    return "was" if count == 1 else "were"


def _have(count: int) -> str:
    return "has" if count == 1 else "have"


async def gather_stats() -> dict:
    """Run the aggregate queries and return them as a plain dict."""

    now = datetime.now(timezone.utc)
    today = now.date()
    month_start = datetime(now.year, now.month, 1, tzinfo=timezone.utc)

    async with AsyncSessionFactory() as db:
        total_deals = await db.scalar(select(func.count()).select_from(Deal)) or 0
        deals_this_month = (
            await db.scalar(
                select(func.count())
                .select_from(Deal)
                .where(Deal.created_at >= month_start)
            )
            or 0
        )

        status_rows = (
            await db.execute(select(DealStatus.id, DealStatus.name, DealStatus.code))
        ).all()
        won_ids = [
            row.id
            for row in status_rows
            if "won" in f"{row.code} {row.name}".lower()
        ]
        lost_ids = [
            row.id
            for row in status_rows
            if "lost" in f"{row.code} {row.name}".lower()
        ]

        won_deals = (
            await db.scalar(
                select(func.count())
                .select_from(Deal)
                .where(Deal.deal_status_id.in_(won_ids))
            )
            if won_ids
            else 0
        ) or 0
        lost_deals = (
            await db.scalar(
                select(func.count())
                .select_from(Deal)
                .where(Deal.deal_status_id.in_(lost_ids))
            )
            if lost_ids
            else 0
        ) or 0

        by_status = (
            await db.execute(
                select(DealStatus.name, func.count(Deal.id))
                .join(Deal, Deal.deal_status_id == DealStatus.id)
                .group_by(DealStatus.name)
                .order_by(func.count(Deal.id).desc())
            )
        ).all()

        total_leads = (
            await db.scalar(
                select(func.count())
                .select_from(Lead)
                .where(Lead.is_deleted.is_(False))
            )
            or 0
        )
        converted_leads = (
            await db.scalar(
                select(func.count())
                .select_from(Lead)
                .where(Lead.is_deleted.is_(False), Lead.is_converted.is_(True))
            )
            or 0
        )
        leads_this_month = (
            await db.scalar(
                select(func.count())
                .select_from(Lead)
                .where(
                    Lead.is_deleted.is_(False),
                    Lead.created_at >= month_start,
                )
            )
            or 0
        )

        total_invoices = (
            await db.scalar(
                select(func.count())
                .select_from(Invoice)
                .where(Invoice.is_deleted.is_(False))
            )
            or 0
        )
        unpaid_invoices = (
            await db.scalar(
                select(func.count())
                .select_from(Invoice)
                .where(
                    Invoice.is_deleted.is_(False),
                    Invoice.status.in_(
                        [InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID]
                    ),
                )
            )
            or 0
        )
        invoiced_amount = (
            await db.scalar(
                select(func.coalesce(func.sum(Invoice.grand_total), 0)).where(
                    Invoice.is_deleted.is_(False),
                    Invoice.status != InvoiceStatus.CANCELLED,
                )
            )
            or 0
        )

        active_users = (
            await db.scalar(
                select(func.count())
                .select_from(User)
                .where(User.is_deleted.is_(False))
            )
            or 0
        )
        companies = (
            await db.scalar(
                select(func.count())
                .select_from(Company)
                .where(Company.is_deleted.is_(False))
            )
            or 0
        )

        attendance_today = (
            await db.scalar(
                select(func.count())
                .select_from(Attendance)
                .where(
                    Attendance.attendance_date == today,
                    Attendance.is_deleted.is_(False),
                )
            )
            or 0
        )

        # ---- detail lists (bounded) -----------------------------------

        employee_rows = (
            await db.execute(
                select(
                    User.first_name,
                    User.last_name,
                    User.email,
                    SalaryStructure.name,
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
                .where(EmployeeSalary.is_deleted.is_(False))
                .order_by(
                    User.first_name,
                    EmployeeSalary.effective_from.desc(),
                )
                .limit(DETAIL_LIMIT)
            )
        ).all()

        deal_rows = (
            await db.execute(
                select(
                    Deal.title,
                    Deal.client_name,
                    DealStatus.name,
                    Deal.budget,
                    User.first_name,
                    User.last_name,
                    Deal.created_at,
                )
                .join(DealStatus, Deal.deal_status_id == DealStatus.id)
                .join(User, Deal.assigned_to == User.id, isouter=True)
                .order_by(Deal.created_at.desc())
                .limit(DETAIL_LIMIT)
            )
        ).all()

        lead_rows = (
            await db.execute(
                select(
                    Lead.first_name,
                    Lead.email,
                    Lead.phone,
                    Lead.status_id,
                    Lead.source,
                    Lead.lead_type,
                    Lead.is_converted,
                    Lead.created_at,
                )
                .where(Lead.is_deleted.is_(False))
                .order_by(Lead.created_at.desc())
                .limit(DETAIL_LIMIT)
            )
        ).all()
        lead_status_names = dict(
            (
                await db.execute(select(LeadStatus.id, LeadStatus.name))
            ).all()
        )

        invoice_rows = (
            await db.execute(
                select(
                    Invoice.invoice_number,
                    Invoice.customer_name,
                    Invoice.grand_total,
                    Invoice.status,
                    Invoice.invoice_date,
                    Invoice.due_date,
                )
                .where(Invoice.is_deleted.is_(False))
                .order_by(Invoice.invoice_date.desc())
                .limit(DETAIL_LIMIT)
            )
        ).all()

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
                .limit(DETAIL_LIMIT)
            )
        ).all()

        company_rows = (
            await db.execute(
                select(Company.name, Company.is_active)
                .where(Company.is_deleted.is_(False))
                .order_by(Company.name)
                .limit(DETAIL_LIMIT)
            )
        ).all()

    return {
        "as_of": today.isoformat(),
        "deals": {
            "total": total_deals,
            "won": won_deals,
            "lost": lost_deals,
            "active": max(total_deals - won_deals - lost_deals, 0),
            "created_this_month": deals_this_month,
            "by_status": [
                {"status": name, "count": count} for name, count in by_status
            ],
            "list": [
                {
                    "title": title,
                    "client": client,
                    "status": status,
                    "budget": budget,
                    "assignee": _full_name(first, last) if first else None,
                }
                for title, client, status, budget, first, last, _ in deal_rows
            ],
        },
        "leads": {
            "total": total_leads,
            "converted": converted_leads,
            "created_this_month": leads_this_month,
            "list": [
                {
                    "name": _full_name(first),
                    "email": email,
                    "phone": phone,
                    "status": lead_status_names.get(status_id),
                    "source": source,
                    "type": lead_type,
                    "converted": bool(converted),
                }
                for first, email, phone, status_id, source, lead_type, converted, _ in lead_rows
            ],
        },
        "invoices": {
            "total": total_invoices,
            "unpaid_or_partial": unpaid_invoices,
            "invoiced_amount_total": float(invoiced_amount),
            "list": [
                {
                    "number": number,
                    "customer": customer,
                    "amount": float(amount or 0),
                    "status": InvoiceStatus.LABELS.get(status, str(status)),
                    "invoice_date": inv_date.isoformat() if inv_date else None,
                    "due_date": due.isoformat() if due else None,
                }
                for number, customer, amount, status, inv_date, due in invoice_rows
            ],
        },
        "users": {
            "active": active_users,
            "list": [
                {
                    "name": _full_name(first, last),
                    "email": email,
                    "phone": phone,
                    "role": role,
                    "active": bool(is_active),
                }
                for first, last, email, phone, role, is_active in user_rows
            ],
        },
        "companies": {
            "total": companies,
            "list": [
                {"name": name, "active": bool(is_active)}
                for name, is_active in company_rows
            ],
        },
        "attendance": {"marked_today": attendance_today},
        "employees": {
            "list": [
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
                ) in employee_rows
            ]
        },
    }


def _truncation_note(shown: int, total: int) -> str:
    return f" (showing {shown} of {total})" if total > shown else ""


def format_summary(stats: dict) -> str:
    """Just the totals block - used to ground the tool-calling agent."""

    deals = stats["deals"]
    leads = stats["leads"]
    invoices = stats["invoices"]

    lines = [
        f"(as of {stats['as_of']}, all companies)",
        (
            f"- Deals: {deals['total']} total "
            f"({deals['active']} active, {deals['won']} won, {deals['lost']} lost); "
            f"{deals['created_this_month']} created this month."
        ),
    ]

    if deals["by_status"]:
        parts = ", ".join(
            f"{row['status']}: {row['count']}" for row in deals["by_status"][:8]
        )
        lines.append(f"  Deals by status -> {parts}")

    lines.append(
        f"- Leads: {leads['total']} total, {leads['converted']} converted, "
        f"{leads['created_this_month']} added this month."
    )
    lines.append(
        f"- Invoices: {invoices['total']} total, "
        f"{invoices['unpaid_or_partial']} unpaid or partially paid; "
        f"total invoiced amount {_money(invoices['invoiced_amount_total'])}."
    )
    lines.append(
        f"- Team: {stats['users']['active']} active users across "
        f"{stats['companies']['total']} companies."
    )
    lines.append(
        f"- Attendance marked today: {stats['attendance']['marked_today']}."
    )
    return "\n".join(lines)


def format_snapshot(stats: dict) -> str:
    """Render the whole stats dict, including detail lists.

    Used as the offline fallback when the AI gateway is unreachable.
    """

    deals = stats["deals"]
    leads = stats["leads"]
    invoices = stats["invoices"]
    users = stats["users"]
    companies = stats["companies"]
    employees = stats["employees"]["list"]

    lines = [
        f"CRM data snapshot (as of {stats['as_of']}, all companies).",
        "",
        "== Summary ==",
        format_summary(stats),
    ]

    # ---- Employees & salaries ----
    if employees:
        lines.append("")
        lines.append("== Employees & salaries ==")
        for emp in employees:
            gross = (
                _money(emp["gross_salary"])
                if emp["gross_salary"] is not None
                else "n/a"
            )
            period = emp["effective_from"] or "?"
            if emp["effective_to"]:
                period += f" to {emp['effective_to']}"
            else:
                period += " onwards"
            lines.append(
                f"- {emp['name']} ({emp['email']}): structure {emp['structure']}, "
                f"basic {_money(emp['basic_salary'])}, gross {gross}, "
                f"{emp['status']}, effective {period}"
                + (f" - {emp['remarks']}" if emp["remarks"] else "")
            )

    # ---- Users ----
    if users["list"]:
        lines.append("")
        lines.append(
            "== Users ==" + _truncation_note(len(users["list"]), users["active"])
        )
        for user in users["list"]:
            role = user["role"] or "no role"
            state = "active" if user["active"] else "inactive"
            phone = f", {user['phone']}" if user["phone"] else ""
            lines.append(
                f"- {user['name']} ({user['email']}{phone}) - {role}, {state}"
            )

    # ---- Companies ----
    if companies["list"]:
        lines.append("")
        lines.append("== Companies ==")
        for company in companies["list"]:
            state = "active" if company["active"] else "inactive"
            lines.append(f"- {company['name']} ({state})")

    # ---- Deals ----
    if deals["list"]:
        lines.append("")
        lines.append(
            "== Deals ==" + _truncation_note(len(deals["list"]), deals["total"])
        )
        for deal in deals["list"]:
            budget = f", budget {deal['budget']}" if deal["budget"] else ""
            assignee = (
                f", assigned to {deal['assignee']}" if deal["assignee"] else ""
            )
            lines.append(
                f"- \"{deal['title']}\" for {deal['client']} - "
                f"{deal['status']}{budget}{assignee}"
            )

    # ---- Leads ----
    if leads["list"]:
        lines.append("")
        lines.append(
            "== Leads ==" + _truncation_note(len(leads["list"]), leads["total"])
        )
        for lead in leads["list"]:
            bits = [lead["name"]]
            if lead["email"]:
                bits.append(lead["email"])
            meta = ", ".join(
                part
                for part in (
                    lead["status"],
                    f"source {lead['source']}" if lead["source"] else None,
                    lead["type"],
                    "converted" if lead["converted"] else None,
                )
                if part
            )
            lines.append(f"- {' / '.join(bits)}" + (f" - {meta}" if meta else ""))

    # ---- Invoices ----
    if invoices["list"]:
        lines.append("")
        lines.append(
            "== Invoices =="
            + _truncation_note(len(invoices["list"]), invoices["total"])
        )
        for inv in invoices["list"]:
            due = f", due {inv['due_date']}" if inv["due_date"] else ""
            lines.append(
                f"- {inv['number']} - {inv['customer']}, "
                f"{_money(inv['amount'])}, {inv['status']}"
                f", dated {inv['invoice_date']}{due}"
            )

    return "\n".join(lines)


def _name_in_text(text: str, people: list[dict]) -> str | None:
    """Return a person's display name if it (or an unambiguous first name)
    appears in ``text``."""

    named = [p for p in people if p.get("name", "").lower() != "(unnamed)"]

    for person in named:
        if all(w in text for w in person["name"].lower().split()):
            return person["name"]

    for person in named:
        first = person["name"].lower().split()[0]
        if len(first) > 2 and re.search(rf"\b{re.escape(first)}\b", text):
            if sum(p["name"].lower().split()[0] == first for p in named) == 1:
                return person["name"]

    return None


def _salary_answer(
    text: str, employees: list[dict], users: list[dict] | None = None
) -> str | None:
    """Answer 'what is X's salary' from the employee list, matched by name."""

    named = [e for e in employees if e["name"].lower() != "(unnamed)"]

    if not named:
        # No salary records at all - still catch a named-person question so we
        # can say so instead of stalling on the AI gateway.
        if users and _name_in_text(text, users):
            return f"No salary record exists for {_name_in_text(text, users)}."
        return None

    # Prefer a full-name match; fall back to a first-name match when it is
    # unambiguous (only one person has that first name).
    matches = [
        e for e in named if all(w in text for w in e["name"].lower().split())
    ]
    if not matches:
        for emp in named:
            first = emp["name"].lower().split()[0]
            if len(first) > 2 and re.search(rf"\b{re.escape(first)}\b", text):
                same_first = {
                    e["name"] for e in named
                    if e["name"].lower().split()[0] == first
                }
                if len(same_first) == 1:
                    matches.append(emp)

    if not matches:
        if users:
            person = _name_in_text(text, users)
            if person:
                return f"No salary record exists for {person}."
        return None

    if len({m["name"] for m in matches}) > 1:
        names = ", ".join(sorted({m["name"] for m in matches}))
        return f"I found several people matching that: {names}. Who did you mean?"

    parts = []
    for emp in matches:
        gross = (
            f", gross {_money(emp['gross_salary'])}"
            if emp["gross_salary"] is not None
            else ""
        )
        period = emp["effective_from"] or "?"
        period += (
            f" to {emp['effective_to']}" if emp["effective_to"] else " onwards"
        )
        parts.append(
            f"{emp['name']}: basic salary {_money(emp['basic_salary'])}{gross} "
            f"on the {emp['structure']} structure ({emp['status']}, "
            f"effective {period})."
        )
    return " ".join(parts)


def try_direct_answer(question: str, stats: dict) -> str | None:
    """Answer a plain count question straight from the stats, or return None.

    Keeps the common questions instant and reliable even when the upstream
    AI gateway is unavailable.
    """

    text = re.sub(r"\s+", " ", question.lower()).strip()

    if "salary" in text or "salaries" in text:
        salary_answer = _salary_answer(
            text, stats["employees"]["list"], stats["users"]["list"]
        )
        if salary_answer is not None:
            return salary_answer

    if not any(word in text for word in _COUNT_WORDS):
        return None

    deals = stats["deals"]
    leads = stats["leads"]
    invoices = stats["invoices"]

    if "deal" in text:
        if "won" in text:
            return f"There {_are(deals['won'])} {_n(deals['won'], 'won deal')}."
        if "lost" in text:
            return f"There {_are(deals['lost'])} {_n(deals['lost'], 'lost deal')}."
        if "active" in text or "open" in text or "ongoing" in text:
            return (
                f"There {_are(deals['active'])} "
                f"{_n(deals['active'], 'active deal')}."
            )
        if "month" in text:
            return (
                f"{_n(deals['created_this_month'], 'deal')} "
                f"{_was(deals['created_this_month'])} created this month."
            )
        return (
            f"There {_are(deals['total'])} {_n(deals['total'], 'deal')} in total "
            f"({deals['active']} active, {deals['won']} won, {deals['lost']} lost)."
        )

    if "lead" in text:
        if "convert" in text:
            return (
                f"{_n(leads['converted'], 'lead')} "
                f"{_have(leads['converted'])} been converted."
            )
        if "month" in text:
            return (
                f"{_n(leads['created_this_month'], 'lead')} "
                f"{_was(leads['created_this_month'])} added this month."
            )
        return (
            f"There {_are(leads['total'])} {_n(leads['total'], 'lead')} in total."
        )

    if "invoice" in text:
        if any(
            word in text
            for word in ("unpaid", "pending", "outstanding", "overdue", "due")
        ):
            unpaid = invoices["unpaid_or_partial"]
            return (
                f"{_n(unpaid, 'invoice')} {_are(unpaid)} unpaid or "
                f"partially paid."
            )
        return (
            f"There {_are(invoices['total'])} "
            f"{_n(invoices['total'], 'invoice')} in total."
        )

    if any(word in text for word in ("user", "employee", "staff", "member")):
        active = stats["users"]["active"]
        return f"There {_are(active)} {_n(active, 'active user')}."

    if "compan" in text:
        total = stats["companies"]["total"]
        return f"There {_are(total)} {_n(total, 'company', 'companies')}."

    if "attendance" in text:
        marked = stats["attendance"]["marked_today"]
        return (
            f"{_n(marked, 'attendance record')} "
            f"{_are(marked)} marked for today."
        )

    return None
