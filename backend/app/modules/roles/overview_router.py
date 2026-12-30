"""Read-only data for the Roles & Permissions screen."""

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.common.dependencies import get_db
from app.common.exceptions import RoleNotFoundError
from app.modules.permissions.dependencies import require_permission
from app.modules.role_permissions.model import RolePermission
from app.modules.roles.model import Role
from app.modules.users.model import User

router = APIRouter(prefix="/roles", tags=["Roles"])


class RoleOverview(BaseModel):
    id: int
    name: str
    description: str | None
    user_count: int
    permission_ids: list[int]


class RoleMember(BaseModel):
    id: int
    first_name: str
    last_name: str
    email: str
    is_active: bool


@router.get(
    "/overview",
    response_model=list[RoleOverview],
    dependencies=[Depends(require_permission("roles.view"))],
)
async def roles_overview(db: AsyncSession = Depends(get_db)):
    """Every role with how many people hold it and what it may do."""

    roles = (await db.execute(select(Role).order_by(Role.id))).scalars().all()

    user_counts = dict((await db.execute(
        select(User.role_id, func.count(User.id))
        .where(User.is_deleted.is_(False), User.role_id.is_not(None))
        .group_by(User.role_id)
    )).all())

    granted: dict[int, list[int]] = {}

    for role_id, permission_id in (await db.execute(
        select(RolePermission.role_id, RolePermission.permission_id)
    )).all():
        granted.setdefault(role_id, []).append(permission_id)

    return [
        {
            "id": role.id,
            "name": role.name,
            "description": role.description,
            "user_count": user_counts.get(role.id, 0),
            "permission_ids": sorted(granted.get(role.id, [])),
        }
        for role in roles
    ]


@router.get(
    "/{role_id}/members",
    response_model=list[RoleMember],
    dependencies=[Depends(require_permission("roles.view"))],
)
async def role_members(role_id: int, db: AsyncSession = Depends(get_db)):
    if not await db.get(Role, role_id):
        raise RoleNotFoundError()

    users = (await db.execute(
        select(User)
        .where(User.role_id == role_id, User.is_deleted.is_(False))
        .order_by(User.first_name, User.last_name)
    )).scalars().all()

    return users
