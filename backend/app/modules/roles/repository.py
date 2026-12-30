from sqlalchemy import func, select

from app.db.base_repository import BaseRepository
from app.modules.companies.model import Company
from app.modules.roles.company_access_model import RoleCompanyAccess
from app.modules.roles.model import Role
from app.modules.users.model import User

class RoleRepository(BaseRepository):

    async def get_by_id(self, role_id: int) -> Role | None:
        result = await self.db.execute(
            select(Role).where(Role.id == role_id)
        )
        return result.scalar_one_or_none()

    async def get_by_name(self, name: str) -> Role | None:
        result = await self.db.execute(
            select(Role).where(Role.name == name)
        )
        return result.scalar_one_or_none()

    async def get_all(self) -> list[Role]:
        result = await self.db.execute(
            select(Role).order_by(Role.id)
        )

        return list(result.scalars().all())

    async def create(self, role: Role) -> Role:
        self.db.add(role)
        return role

    async def update(self, role: Role) -> Role:
        return role

    async def count_users(self, role_id: int) -> int:
        result = await self.db.execute(
            select(func.count(User.id)).where(
                User.role_id == role_id,
                User.is_deleted.is_(False),
            )
        )
        return int(result.scalar_one())

    async def delete(self, role: Role) -> None:
        await self.db.delete(role)

    async def get_companies(self) -> list[Company]:
        result = await self.db.execute(
            select(Company)
            .where(Company.is_deleted.is_(False))
            .order_by(Company.name)
        )
        return list(result.scalars().all())

    async def get_company_access(self, role_id: int) -> list[RoleCompanyAccess]:
        result = await self.db.execute(
            select(RoleCompanyAccess).where(
                RoleCompanyAccess.role_id == role_id
            )
        )
        return list(result.scalars().all())

    async def add_company_access(self, row: RoleCompanyAccess) -> None:
        self.db.add(row)

    async def remove_company_access(self, row: RoleCompanyAccess) -> None:
        await self.db.delete(row)
