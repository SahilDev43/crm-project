"""Turn a new website lead into a deal and hand it to the right person.

Runs inside the request that stores the lead.  The order of preference
for the assignee is:

1. the person already working with this contact (same email or phone),
2. whoever is on shift right now (``lead_assignment_rules``),
3. the company's default assignee,
4. nobody - the deal waits in the queue for someone to accept it.

A lead that repeats an earlier one (same contact, same message, within a
day) is stored but gets no second deal.
"""

import logging
import re
from datetime import datetime, time, timedelta, timezone

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.common.scope import can_be_assigned_deals
from app.core.timezone import BUSINESS_TIMEZONE
from app.modules.deal_statuses.model import DealStatus
from app.modules.deals.model import Deal
from app.modules.feeds.model import ActivityFeed
from app.modules.lead_assignments.model import (
    LeadAssignmentRule,
    LeadAssignmentSetting,
)
from app.modules.leads.model import Lead, LeadStatus
from app.modules.role_permissions.model import RolePermission
from app.modules.roles.model import Role
from app.modules.users.model import User

logger = logging.getLogger(__name__)

DUPLICATE_WINDOW = timedelta(hours=24)
QUEUE_STATUS_CODE = "in_queue"


def normalise_email(value: str | None) -> str:
    return (value or "").strip().lower()


def normalise_phone(value: str | None) -> str:
    return re.sub(r"\D", "", value or "")


def normalise_message(value: str | None) -> str:
    return re.sub(r"\s+", " ", value or "").strip().lower()


def rule_covers(rule: LeadAssignmentRule, weekday: int, now: time) -> bool:
    """Is the shift running at ``now`` on ISO ``weekday``."""

    start, end = rule.start_time, rule.end_time

    if start < end:
        return rule.day_of_week == weekday and start <= now < end

    # Overnight shift: it starts on its own day and ends the next morning.
    if rule.day_of_week == weekday and now >= start:
        return True

    previous_day = 7 if weekday == 1 else weekday - 1

    return rule.day_of_week == previous_day and now < end


class LeadAutoDeal:

    def __init__(self, db: AsyncSession):
        self.db = db

    async def run(self, lead: Lead) -> Deal | None:
        """Create the deal for ``lead``.  Never raises: a problem here must
        not cost the lead itself."""

        try:
            async with self.db.begin_nested():
                return await self._convert(lead)
        except Exception:
            logger.exception(
                "Automatic deal for lead %s failed; the lead is kept", lead.id
            )
            return None

    # ------------------------------------------------------------------

    async def _convert(self, lead: Lead) -> Deal | None:
        setting = await self.db.get(LeadAssignmentSetting, lead.company_id)

        if setting is not None and not setting.auto_create_deals:
            return None

        if await self._is_duplicate(lead):
            return None

        status = await self._queue_status()

        if status is None:
            return None

        assignee, reason = await self._pick_assignee(lead, setting)

        name = (lead.first_name or "").strip()
        business = (lead.client_company_name or "").strip()
        contact = (lead.email or "").strip() or (lead.phone or "").strip()

        deal = Deal(
            title=business or name or contact or "Website lead",
            client_name=(name or business or contact or "Unknown")[:255],
            deal_status_id=status.id,
            job_description=lead.message,
            url=(lead.website_url or lead.link or None),
            client_email=lead.email,
            client_phone=lead.phone,
            contact_email=lead.email,
            contact_phone=lead.phone,
            company_id=lead.company_id,
            lead_id=lead.id,
            external_lead_id=lead.external_lead_id,
            assigned_to=assignee.id if assignee else None,
            created_by=None,
        )

        self.db.add(deal)
        await self.db.flush()

        self.db.add(ActivityFeed(
            subject_type="deal",
            subject_id=deal.id,
            user_id=None,
            event_type="created",
            content="Created automatically from a website lead",
            metadata_json={"lead_id": lead.id},
        ))

        if assignee:
            self.db.add(ActivityFeed(
                subject_type="deal",
                subject_id=deal.id,
                user_id=None,
                event_type="assigned",
                content=(
                    f"Assigned automatically to {assignee.first_name} "
                    f"{assignee.last_name} ({reason})"
                ),
                metadata_json={
                    "assigned_to": assignee.id,
                    "reason": reason,
                },
            ))

        lead.is_converted = True

        converted = (await self.db.execute(
            select(LeadStatus).where(LeadStatus.code == "converted")
        )).scalar_one_or_none()

        if converted:
            lead.status_id = converted.id

        await self.db.flush()

        return deal

    async def _queue_status(self) -> DealStatus | None:
        status = (await self.db.execute(
            select(DealStatus).where(DealStatus.code == QUEUE_STATUS_CODE)
        )).scalar_one_or_none()

        if status:
            return status

        return (await self.db.execute(
            select(DealStatus)
            .where(DealStatus.is_active.is_(True))
            .order_by(DealStatus.id)
            .limit(1)
        )).scalar_one_or_none()

    def _same_contact(self, lead: Lead, email_column, phone_column):
        """SQL condition: the row belongs to the lead's contact."""

        conditions = []

        email = normalise_email(lead.email)
        phone = normalise_phone(lead.phone)

        if email:
            conditions.append(func.lower(func.trim(email_column)) == email)

        # Short numbers are too easy to collide on.
        if len(phone) >= 7:
            conditions.append(
                func.regexp_replace(
                    func.coalesce(phone_column, ""), r"\D", "", "g"
                ) == phone
            )

        return or_(*conditions) if conditions else None

    async def _is_duplicate(self, lead: Lead) -> bool:
        same_contact = self._same_contact(lead, Lead.email, Lead.phone)

        if same_contact is None:
            return False

        earlier = (await self.db.execute(
            select(Lead.message).where(
                Lead.company_id == lead.company_id,
                Lead.id != lead.id,
                Lead.created_at
                >= datetime.now(timezone.utc) - DUPLICATE_WINDOW,
                same_contact,
            )
        )).scalars().all()

        message = normalise_message(lead.message)

        return any(normalise_message(item) == message for item in earlier)

    async def _load_users(self, user_ids: set[int]) -> dict[int, User]:
        if not user_ids:
            return {}

        users = (await self.db.execute(
            select(User)
            .options(
                selectinload(User.role)
                .selectinload(Role.role_permissions)
                .selectinload(RolePermission.permission)
            )
            .where(
                User.id.in_(user_ids),
                User.is_deleted.is_(False),
                User.is_active.is_(True),
            )
        )).scalars().all()

        return {user.id: user for user in users}

    async def _eligible(self, user_ids, company_id: int) -> dict[int, User]:
        """Of these users, the active ones who can open the company's deals."""

        users = await self._load_users(set(user_ids))

        return {
            user_id: user
            for user_id, user in users.items()
            if can_be_assigned_deals(user, company_id)
        }

    async def _pick_assignee(
        self,
        lead: Lead,
        setting: LeadAssignmentSetting | None,
    ) -> tuple[User | None, str]:

        company_id = lead.company_id

        # 1. Whoever already works with this contact keeps them.
        same_contact = self._same_contact(
            lead, Deal.client_email, Deal.client_phone
        )

        if same_contact is not None:
            previous = (await self.db.execute(
                select(Deal.assigned_to)
                .where(
                    Deal.company_id == company_id,
                    Deal.assigned_to.is_not(None),
                    same_contact,
                )
                .order_by(Deal.id.desc())
                .limit(1)
            )).scalar_one_or_none()

            if previous is not None:
                user = (await self._eligible([previous], company_id)).get(
                    previous
                )

                if user:
                    return user, "returning contact"

        # 2. Whoever is on shift now.
        now = datetime.now(BUSINESS_TIMEZONE)

        rules = (await self.db.execute(
            select(LeadAssignmentRule)
            .where(
                LeadAssignmentRule.company_id == company_id,
                LeadAssignmentRule.is_active.is_(True),
            )
            .order_by(LeadAssignmentRule.id)
        )).scalars().all()

        on_shift = [
            rule.user_id
            for rule in rules
            if rule_covers(rule, now.isoweekday(), now.time())
        ]

        if on_shift:
            eligible = await self._eligible(on_shift, company_id)
            candidates = [
                user_id
                for user_id in dict.fromkeys(on_shift)
                if user_id in eligible
            ]

            if candidates:
                # Several people on the same shift share the leads: the
                # one who received the fewest in the last day goes next.
                counts = dict((await self.db.execute(
                    select(Deal.assigned_to, func.count(Deal.id))
                    .where(
                        Deal.company_id == company_id,
                        Deal.assigned_to.in_(candidates),
                        Deal.created_at
                        >= datetime.now(timezone.utc) - timedelta(hours=24),
                    )
                    .group_by(Deal.assigned_to)
                )).all())

                chosen = min(
                    candidates, key=lambda user_id: counts.get(user_id, 0)
                )

                return eligible[chosen], "on shift"

        # 3. The company's default person.
        if setting is not None and setting.default_assignee_id is not None:
            user = (await self._eligible(
                [setting.default_assignee_id], company_id
            )).get(setting.default_assignee_id)

            if user:
                return user, "default assignee"

        # 4. Nobody: the deal waits in the queue.
        return None, ""
