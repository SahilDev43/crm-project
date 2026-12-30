"""Permissions of one member, apart from their role."""

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.common.access import DataScope, get_data_scope
from app.common.dependencies import get_db
from app.common.exceptions import UserNotFoundError
from app.modules.permissions.dependencies import require_permission
from app.modules.permissions.model import Permission
from app.modules.role_permissions.model import RolePermission
from app.modules.roles.model import Role
from app.modules.users.model import User
from app.modules.users.permission_override_model import UserPermissionOverride

router = APIRouter(prefix="/users", tags=["Users"])


class MemberPermissions(BaseModel):
    user_id: int
    role_id: int | None
    role_name: str | None
    # What the role gives.
    role_permission_ids: list[int]
    # What the member can do in the end.
    permission_ids: list[int]
    # How the member differs from the role.
    added_ids: list[int]
    removed_ids: list[int]


class MemberPermissionsUpdate(BaseModel):
    # The full list the member should end up with.
    permission_ids: list[int] = Field(max_length=2000)


async def _member(user_id: int, scope: DataScope, db: AsyncSession) -> User:
    user = await db.get(User, user_id)

    if (
        not user
        or user.is_deleted
        or not scope.allows_company(user.company_id)
    ):
        raise UserNotFoundError()

    return user


async def _state(user: User, db: AsyncSession) -> dict:
    role_ids: set[int] = set()
    role = await db.get(Role, user.role_id) if user.role_id else None

    if user.role_id is not None:
        role_ids = set((await db.execute(
            select(RolePermission.permission_id).where(
                RolePermission.role_id == user.role_id
            )
        )).scalars().all())

    overrides = (await db.execute(
        select(
            UserPermissionOverride.permission_id,
            UserPermissionOverride.granted,
        ).where(UserPermissionOverride.user_id == user.id)
    )).all()

    added = {pid for pid, granted in overrides if granted} - role_ids
    removed = {pid for pid, granted in overrides if not granted} & role_ids

    return {
        "user_id": user.id,
        "role_id": user.role_id,
        "role_name": role.name if role else None,
        "role_permission_ids": sorted(role_ids),
        "permission_ids": sorted((role_ids | added) - removed),
        "added_ids": sorted(added),
        "removed_ids": sorted(removed),
    }


@router.get(
    "/{user_id}/permissions",
    response_model=MemberPermissions,
    dependencies=[Depends(require_permission("permissions.view"))],
)
async def get_member_permissions(
    user_id: int,
    scope: DataScope = Depends(get_data_scope),
    db: AsyncSession = Depends(get_db),
):
    return await _state(await _member(user_id, scope, db), db)


@router.put(
    "/{user_id}/permissions",
    response_model=MemberPermissions,
    dependencies=[Depends(require_permission("permissions.assign"))],
)
async def set_member_permissions(
    user_id: int,
    data: MemberPermissionsUpdate,
    scope: DataScope = Depends(get_data_scope),
    db: AsyncSession = Depends(get_db),
):
    """Save what this one member can do.  Only the differences from their
    role are stored, so later changes to the role still reach them."""

    user = await _member(user_id, scope, db)

    known = set((await db.execute(select(Permission.id))).scalars().all())
    wanted = set(data.permission_ids) & known

    role_ids = set((await _state(user, db))["role_permission_ids"])

    await db.execute(
        delete(UserPermissionOverride).where(
            UserPermissionOverride.user_id == user.id
        )
    )

    for permission_id in wanted - role_ids:
        db.add(UserPermissionOverride(
            user_id=user.id, permission_id=permission_id, granted=True
        ))

    for permission_id in role_ids - wanted:
        db.add(UserPermissionOverride(
            user_id=user.id, permission_id=permission_id, granted=False
        ))

    await db.commit()

    return await _state(user, db)


@router.delete(
    "/{user_id}/permissions",
    response_model=MemberPermissions,
    dependencies=[Depends(require_permission("permissions.assign"))],
)
async def reset_member_permissions(
    user_id: int,
    scope: DataScope = Depends(get_data_scope),
    db: AsyncSession = Depends(get_db),
):
    """Back to exactly what the member's role gives."""

    user = await _member(user_id, scope, db)

    await db.execute(
        delete(UserPermissionOverride).where(
            UserPermissionOverride.user_id == user.id
        )
    )
    await db.commit()

    return await _state(user, db)
