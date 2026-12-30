from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.common.exceptions import (
    CompanyNotFoundError,
    DealAssigneeNoAccessError,
    LeadAssignmentRuleNotFoundError,
    LeadAssignmentTimeError,
    UserInactiveError,
    UserNotFoundError,
)
from app.common.scope import DataScope, can_be_assigned_deals
from app.db.unit_of_work import UnitOfWork
from app.modules.companies.model import Company
from app.modules.lead_assignments.model import (
    LeadAssignmentRule,
    LeadAssignmentSetting,
)
from app.modules.lead_assignments.schema import (
    LeadAssignmentRuleCreate,
    LeadAssignmentRuleUpdate,
    LeadAssignmentSettingUpdate,
)
from app.modules.role_permissions.model import RolePermission
from app.modules.roles.model import Role
from app.modules.users.model import User


class LeadAssignmentService:

    def __init__(self, db: AsyncSession, uow: UnitOfWork):
        self.db = db
        self.uow = uow

    # ---- lookups -------------------------------------------------------

    async def _companies(self, scope: DataScope) -> dict[int, Company]:
        query = select(Company).where(Company.is_deleted.is_(False))

        visible = scope.visible_company_ids()

        if visible is not None:
            query = query.where(Company.id.in_(visible))

        companies = (await self.db.execute(
            query.order_by(Company.name)
        )).scalars().all()

        return {company.id: company for company in companies}

    async def _company(self, company_id: int, scope: DataScope) -> Company:
        company = (await self._companies(scope)).get(company_id)

        if not company:
            raise CompanyNotFoundError()

        return company

    async def _users(self, user_ids: set[int]) -> dict[int, User]:
        if not user_ids:
            return {}

        users = (await self.db.execute(
            select(User)
            .options(
                selectinload(User.role)
                .selectinload(Role.role_permissions)
                .selectinload(RolePermission.permission)
            )
            .where(User.id.in_(user_ids), User.is_deleted.is_(False))
        )).scalars().all()

        return {user.id: user for user in users}

    async def _assignee(self, user_id: int, company_id: int) -> User:
        """A user who can be given this company's deals, or an error."""

        user = (await self._users({user_id})).get(user_id)

        if not user:
            raise UserNotFoundError()

        if not user.is_active:
            raise UserInactiveError()

        if not can_be_assigned_deals(user, company_id):
            raise DealAssigneeNoAccessError()

        return user

    @staticmethod
    def _name(user: User | None) -> str:
        return f"{user.first_name} {user.last_name}" if user else "Deleted user"

    def _rule_out(self, rule, companies, users) -> dict:
        user = users.get(rule.user_id)

        return {
            "id": rule.id,
            "company_id": rule.company_id,
            "company_name": companies[rule.company_id].name,
            "user_id": rule.user_id,
            "user_name": self._name(user),
            "day_of_week": rule.day_of_week,
            "start_time": rule.start_time,
            "end_time": rule.end_time,
            "is_active": rule.is_active,
            "user_eligible": bool(
                user
                and user.is_active
                and can_be_assigned_deals(user, rule.company_id)
            ),
        }

    # ---- rules ---------------------------------------------------------

    async def get_rules(
        self,
        scope: DataScope,
        company_id: int | None = None,
    ) -> list[dict]:
        companies = await self._companies(scope)

        if company_id is not None:
            companies = {
                key: value
                for key, value in companies.items()
                if key == company_id
            }

        if not companies:
            return []

        rules = (await self.db.execute(
            select(LeadAssignmentRule)
            .where(LeadAssignmentRule.company_id.in_(companies.keys()))
            .order_by(
                LeadAssignmentRule.company_id,
                LeadAssignmentRule.day_of_week,
                LeadAssignmentRule.start_time,
                LeadAssignmentRule.id,
            )
        )).scalars().all()

        users = await self._users({rule.user_id for rule in rules})

        return [self._rule_out(rule, companies, users) for rule in rules]

    async def create_rules(
        self,
        data: LeadAssignmentRuleCreate,
        scope: DataScope,
    ) -> list[dict]:
        company = await self._company(data.company_id, scope)
        user = await self._assignee(data.user_id, company.id)

        rules = [
            LeadAssignmentRule(
                company_id=company.id,
                user_id=user.id,
                day_of_week=day,
                start_time=data.start_time,
                end_time=data.end_time,
            )
            for day in sorted(set(data.days))
        ]

        async with self.uow:
            self.db.add_all(rules)
            await self.db.flush()

        for rule in rules:
            await self.db.refresh(rule)

        return [
            self._rule_out(rule, {company.id: company}, {user.id: user})
            for rule in rules
        ]

    async def _rule(self, rule_id: int, scope: DataScope):
        rule = await self.db.get(LeadAssignmentRule, rule_id)

        if not rule:
            raise LeadAssignmentRuleNotFoundError()

        companies = await self._companies(scope)

        if rule.company_id not in companies:
            raise LeadAssignmentRuleNotFoundError()

        return rule, companies

    async def update_rule(
        self,
        rule_id: int,
        data: LeadAssignmentRuleUpdate,
        scope: DataScope,
    ) -> dict:
        rule, companies = await self._rule(rule_id, scope)

        changes = data.model_dump(exclude_unset=True)

        # A field sent as null means "leave it alone", not "clear it".
        changes = {
            key: value for key, value in changes.items() if value is not None
        }

        if "user_id" in changes:
            await self._assignee(changes["user_id"], rule.company_id)

        start = changes.get("start_time", rule.start_time)
        end = changes.get("end_time", rule.end_time)

        if start == end:
            raise LeadAssignmentTimeError()

        async with self.uow:
            for key, value in changes.items():
                setattr(rule, key, value)

            await self.db.flush()

        await self.db.refresh(rule)

        users = await self._users({rule.user_id})

        return self._rule_out(rule, companies, users)

    async def delete_rule(self, rule_id: int, scope: DataScope) -> None:
        rule, _ = await self._rule(rule_id, scope)

        async with self.uow:
            await self.db.delete(rule)
            await self.db.flush()

    # ---- company settings ----------------------------------------------

    async def get_settings(self, scope: DataScope) -> list[dict]:
        companies = await self._companies(scope)

        if not companies:
            return []

        settings = {
            item.company_id: item
            for item in (await self.db.execute(
                select(LeadAssignmentSetting).where(
                    LeadAssignmentSetting.company_id.in_(companies.keys())
                )
            )).scalars().all()
        }

        users = await self._users({
            item.default_assignee_id
            for item in settings.values()
            if item.default_assignee_id is not None
        })

        result = []

        for company in companies.values():
            item = settings.get(company.id)
            assignee_id = item.default_assignee_id if item else None

            result.append({
                "company_id": company.id,
                "company_name": company.name,
                # No row yet means the default: deals are created.
                "auto_create_deals": item.auto_create_deals if item else True,
                "default_assignee_id": assignee_id,
                "default_assignee_name": (
                    self._name(users.get(assignee_id))
                    if assignee_id is not None
                    else None
                ),
            })

        return result

    async def update_setting(
        self,
        company_id: int,
        data: LeadAssignmentSettingUpdate,
        scope: DataScope,
    ) -> dict:
        company = await self._company(company_id, scope)

        if data.default_assignee_id is not None:
            await self._assignee(data.default_assignee_id, company.id)

        item = await self.db.get(LeadAssignmentSetting, company.id)

        async with self.uow:
            if item is None:
                item = LeadAssignmentSetting(company_id=company.id)
                self.db.add(item)

            item.auto_create_deals = data.auto_create_deals
            item.default_assignee_id = data.default_assignee_id

            await self.db.flush()

        return next(
            row
            for row in await self.get_settings(scope)
            if row["company_id"] == company.id
        )
