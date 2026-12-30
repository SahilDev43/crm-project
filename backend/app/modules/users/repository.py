from sqlalchemy import cast, func, select, String
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.users.model import User
from sqlalchemy.orm import selectinload
from app.modules.roles.model import Role
from app.modules.role_permissions.model import RolePermission
from app.db.base_repository import BaseRepository

class UserRepository(BaseRepository):

    async def get_by_id(self, user_id: int) -> User | None:
        result = await self.db.execute(
            select(User)
            .options(
                selectinload(User.role)
                .selectinload(Role.role_permissions)
                .selectinload(RolePermission.permission)
            )
            .where(User.id == user_id, User.is_deleted.is_(False))
        )
        return result.scalar_one_or_none()

    async def get_by_email(self, email: str) -> User | None:
        result = await self.db.execute(
            select(User).where(
                func.lower(User.email) == email.strip().lower(),
                User.is_deleted.is_(False),
            )
        )
        return result.scalars().first()

    async def release_deleted_email(self, email: str) -> None:
        """Free an email still held by a soft-deleted user.

        The unique index on ``users.email`` also covers deleted rows, so
        without this a deleted user's email could never be used again.
        """
        result = await self.db.execute(
            select(User).where(
                func.lower(User.email) == email.strip().lower(),
                User.is_deleted.is_(True),
            )
        )

        for user in result.scalars().all():
            user.email = f"deleted-{user.id}-{user.email}"[:100]

        await self.db.flush()

    async def get_active_with_roles(self) -> list[User]:
        """Every active user with role, permissions and company access."""
        result = await self.db.execute(
            select(User)
            .options(
                selectinload(User.role)
                .selectinload(Role.role_permissions)
                .selectinload(RolePermission.permission)
            )
            .where(User.is_deleted.is_(False), User.is_active.is_(True))
            .order_by(User.first_name, User.last_name)
        )
        return list(result.scalars().all())

    async def get_all(
        self,
        search: str | None = None,
        page: int = 1,
        page_size: int = 20,
        company_id: int | None = None,
    ) -> tuple[list[User], int]:

        query = (
            select(User)
            .outerjoin(Role, User.role_id == Role.id)
            .where(User.is_deleted.is_(False))
        )

        if company_id is not None:
            query = query.where(User.company_id == company_id)

        if search:
            search_value = f"%{search.strip()}%"

            query = query.where(
                User.first_name.ilike(search_value)
                | User.last_name.ilike(search_value)
                | User.email.ilike(search_value)
                | User.phone.ilike(search_value)
                | Role.name.ilike(search_value)
                | cast(User.id, String).ilike(search_value)
            )

        count_query = select(
            func.count()
        ).select_from(query.subquery())

        count_result = await self.db.execute(count_query)

        total = count_result.scalar_one()

        offset = (page - 1) * page_size

        query = (
            query
            .order_by(User.id)
            .offset(offset)
            .limit(page_size)
        )

        result = await self.db.execute(query)

        items = list(result.scalars().all())

        return items, total

    async def create(self, user: User) -> User:
        self.db.add(user)
        return user

    async def update(self, user: User) -> User:
        return user

    async def delete(self, user: User) -> None:
        user.is_deleted = True
        user.is_active = False

        return user