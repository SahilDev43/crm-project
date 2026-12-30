from app.db.unit_of_work import UnitOfWork
from app.modules.roles.model import Role
from app.modules.roles.repository import RoleRepository
from app.modules.roles.company_access_model import DealAccess, RoleCompanyAccess
from app.modules.roles.schema import (
    RoleCompanyAccessItem,
    RoleCreate,
    RoleUpdate,
)
from app.common.exceptions import (
    RoleAlreadyExistsError,
    RoleInUseError,
    RoleNotFoundError,
)

class RoleService:
    def __init__(
            self,
            repo: RoleRepository,
            uow: UnitOfWork
    ):
        self.repo = repo
        self.uow = uow

    async def create_role(self, data: RoleCreate) -> Role:

        existing = await self.repo.get_by_name(data.name)

        if existing:
            raise RoleAlreadyExistsError()

        role = Role(
            name=data.name,
            description=data.description
        )

        async with self.uow:
            await self.repo.create(role)
            await self.repo.flush()

        await self.repo.refresh(role)

        return role

    async def update_role(
        self,
        role_id: int,
        data: RoleUpdate
    ) -> Role:

        role = await self.repo.get_by_id(role_id)

        if not role:
            raise RoleNotFoundError()

        if data.name is not None and data.name != role.name:
            existing = await self.repo.get_by_name(data.name)

            if existing:
                raise RoleAlreadyExistsError()

        update_data = data.model_dump(exclude_unset=True)

        for field, value in update_data.items():
            setattr(role, field, value)

        async with self.uow:
            await self.repo.update(role)
            await self.repo.flush()

        await self.repo.refresh(role)

        return role

    async def get_roles(self) -> list[Role]:
        return await self.repo.get_all()

    async def get_role(self, role_id: int) -> Role:
        role = await self.repo.get_by_id(role_id)

        if not role:
            raise RoleNotFoundError()
        
        return role

    async def delete_role(self, role_id: int) -> None:
        role = await self.repo.get_by_id(role_id)

        if not role:
            raise RoleNotFoundError()

        # Deleting a role in use would silently strip those users of every
        # permission (and deleting the admin role would lock everyone out).
        if await self.repo.count_users(role_id) > 0:
            raise RoleInUseError()

        async with self.uow:
            await self.repo.delete(role)
            await self.repo.flush()

    async def get_company_access(self, role_id: int) -> list[dict]:
        """The role's access grid: one line per company, including the
        companies the role has no access to yet."""

        role = await self.repo.get_by_id(role_id)

        if not role:
            raise RoleNotFoundError()

        existing = {
            row.company_id: row
            for row in await self.repo.get_company_access(role_id)
        }

        grid = []

        for company in await self.repo.get_companies():
            row = existing.get(company.id)

            grid.append({
                "company_id": company.id,
                "company_name": company.name,
                "can_view_leads": row.can_view_leads if row else False,
                "deals_access": row.deals_access if row else DealAccess.NONE,
                "can_view_queue": row.can_view_queue if row else False,
            })

        return grid

    async def set_company_access(
        self,
        role_id: int,
        items: list[RoleCompanyAccessItem],
    ) -> list[dict]:
        """Replace the role's access grid with ``items``."""

        role = await self.repo.get_by_id(role_id)

        if not role:
            raise RoleNotFoundError()

        company_ids = {company.id for company in await self.repo.get_companies()}

        wanted = {
            item.company_id: item
            for item in items
            if item.company_id in company_ids
            and (
                item.can_view_leads
                or item.deals_access != DealAccess.NONE
                or item.can_view_queue
            )
        }

        existing = {
            row.company_id: row
            for row in await self.repo.get_company_access(role_id)
        }

        async with self.uow:
            for company_id, row in existing.items():
                if company_id not in wanted:
                    await self.repo.remove_company_access(row)

            for company_id, item in wanted.items():
                row = existing.get(company_id)

                if row is None:
                    row = RoleCompanyAccess(
                        role_id=role_id,
                        company_id=company_id,
                    )
                    await self.repo.add_company_access(row)

                row.can_view_leads = item.can_view_leads
                row.deals_access = item.deals_access
                row.can_view_queue = item.can_view_queue

            await self.repo.flush()

        return await self.get_company_access(role_id)
