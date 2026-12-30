from app.common.scope import DataScope
import math

from app.common.exceptions import (
    UserAlreadyExistsError,
    UserNotFoundError,
    RoleNotFoundError,
    CompanyNotFoundError,
    SelfActionNotAllowedError,
)
from app.core.security import hash_password
from app.modules.users.model import User
from app.modules.users.repository import UserRepository
from app.modules.roles.repository import RoleRepository
from app.modules.users.schema import UserCreate, UserUpdate
from app.modules.companies.repository import CompanyRepository
from app.common.storage import StorageService
from app.db.unit_of_work import UnitOfWork
from fastapi import UploadFile

class UserService:

    def __init__(self, repo: UserRepository, uow: UnitOfWork, role_repo: RoleRepository, company_repo: CompanyRepository, storage: StorageService):
        self.repo = repo
        self.uow = uow
        self.role_repo = role_repo
        self.company_repo = company_repo
        self.storage = storage

    async def _get_user(
        self,
        user_id: int,
        scope: DataScope | None = None,
    ) -> User:
        """Load a user the caller may reach (same company unless they
        can see every company); others are reported as missing."""
        user = await self.repo.get_by_id(user_id)

        if not user or (scope and not scope.allows_company(user.company_id)):
            raise UserNotFoundError()

        return user

    async def create_user(
        self,
        data: UserCreate,
        scope: DataScope | None = None,
    ) -> User:

        if scope and not scope.allows_company(data.company_id):
            raise CompanyNotFoundError()

        existing = await self.repo.get_by_email(data.email)

        if existing:
            raise UserAlreadyExistsError()

        #validate company
        company = await self.company_repo.get_by_id(
            data.company_id
        )

        if not company:
            raise CompanyNotFoundError()

        #Don't allow users under inactive company
        if not company.is_active:
            raise CompanyNotFoundError()

        #Validate role if provided
        if data.role_id is not None:
            role = await self.role_repo.get_by_id(
                data.role_id
            )

            if not role:
                raise RoleNotFoundError()

        # A soft-deleted user may still hold this email in the unique index.
        await self.repo.release_deleted_email(data.email)

        user = User(
         first_name=data.first_name,
         last_name=data.last_name,
         email=data.email,
         phone=data.phone,
         password_hash=hash_password(data.password),
         role_id=data.role_id,
         company_id=data.company_id
        )

        async with self.uow:

            await self.repo.create(user)
            await self.repo.flush()

        await self.repo.refresh(user)

        return user

    async def get_users(
        self,
        search: str | None = None,
        page: int = 1,
        page_size: int = 20,
        scope: DataScope | None = None,
    ):

        items, total = await self.repo.get_all(
            search=search,
            page=page,
            page_size=page_size,
            company_id=scope.company_id if scope else None,
        )

        total_pages = (
            math.ceil(total / page_size)
            if total
            else 0
        )

        return {
            "items": items,
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": total_pages,
        }

    async def get_user(self, user_id: int):

        user = await self.repo.get_by_id(user_id)

        if not user:
            raise UserNotFoundError()

        return user

    async def update_user(
            self,
            user_id: int,
            data: UserUpdate,
            current_user_id: int | None = None,
            scope: DataScope | None = None,
    ) -> User:

        user = await self._get_user(user_id, scope)

        update_data = data.model_dump(exclude_unset=True)

        # Only someone who can see every company may move a user to another.
        if (
            scope
            and "company_id" in update_data
            and not scope.allows_company(update_data["company_id"])
        ):
            raise CompanyNotFoundError()

        # Deactivating yourself would lock you out with no way back in.
        if (
            current_user_id == user.id
            and update_data.get("is_active") is False
        ):
            raise SelfActionNotAllowedError()

        #Check duplicate email only when email is being changed
        if "email" in update_data:
            existing = await self.repo.get_by_email(update_data["email"])

            if existing and existing.id != user.id:
                raise UserAlreadyExistsError()

            if update_data["email"] != user.email:
                await self.repo.release_deleted_email(update_data["email"])

        #password must be stored directly
        if "password" in update_data:
            user.password_hash = hash_password(
                update_data.pop("password")
            )

        if "role_id" in update_data and update_data["role_id"] is not None:
            role = await self.role_repo.get_by_id(
                update_data["role_id"]
            )

            if not role:
                raise RoleNotFoundError()

        if "company_id" in update_data and update_data["company_id"] is not None:

            company = await self.company_repo.get_by_id(
                update_data["company_id"]
            )

            if not company:
                raise CompanyNotFoundError()

            if not company.is_active:
                raise CompanyNotFoundError()

        #update remaining fields
        for field, value in update_data.items():
            setattr(user, field, value)

        async with self.uow:
            await self.repo.flush()

        await self.repo.refresh(user)

        return user

    async def delete_user(
            self,
            user_id: int,
            current_user_id: int | None = None,
    ) -> None:

        user = await self.repo.get_by_id(user_id)

        if not user:
            raise UserNotFoundError()

        if current_user_id == user.id:
            raise SelfActionNotAllowedError()

        async with self.uow:
            await self.repo.delete(user)
            await self.repo.flush()

    async def upload_profile_image(
        self,
        user_id: int,
        image: UploadFile
    ) -> User:

        user = await self.repo.get_by_id(user_id)

        if not user:
            raise UserNotFoundError()

        old_image = user.profile_image

        new_image = await self.storage.save_image(
            file=image,
            folder=f"users/{user.id}"
        )

        user.profile_image = new_image

        try:
            async with self.uow:
                await self.repo.flush()
        except Exception:
            #DB Failed, remove newly uploaded file
            self.storage.delete_file(new_image)
            raise

        #DB succeeded, old imae is no longer needed
        if old_image:
            self.storage.delete_file(old_image)

        await self.repo.refresh(user)

        return user

    async def remove_profile_image(
        self,
        user_id: int
    ) -> User:

        user = await self.repo.get_by_id(user_id)

        if not user:
            raise UserNotFoundError()

        old_image = user.profile_image

        user.profile_image = None

        async with self.uow:
            await self.repo.flush()

        if old_image:
            self.storage.delete_file(old_image)

        await self.repo.refresh(user)

        return user
