"""FastAPI dependencies for the data scope described in ``app.common.scope``."""

from fastapi import Depends

from app.common.exceptions import PermissionDeniedError
from app.common.scope import (
    ALL_COMPANIES,
    DataScope,
    build_scope,
    user_permissions,
)
from app.core.jwt import get_current_user

__all__ = [
    "ALL_COMPANIES",
    "DataScope",
    "get_data_scope",
    "require_any_permission",
]


async def get_data_scope(
    current_user=Depends(get_current_user),
) -> DataScope:
    return build_scope(current_user)


def require_any_permission(*names: str):
    """Allow the request when the user's role has at least one of ``names``."""

    async def checker(
        current_user=Depends(get_current_user),
    ):
        if not user_permissions(current_user).intersection(names):
            raise PermissionDeniedError()

        return current_user

    return checker
