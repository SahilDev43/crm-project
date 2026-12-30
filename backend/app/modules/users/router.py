from fastapi import APIRouter, Depends, Query, status, File, UploadFile

from app.modules.users.dependencies import get_user_service
from app.modules.users.schema import(
    UserCreate,
    UserListResponse,
    UserResponse,
    UserUpdate
)

from app.modules.users.service import UserService
from app.common.access import DataScope, get_data_scope
from app.core.jwt import get_current_user
from app.modules.permissions.dependencies import require_permission

router = APIRouter(
    prefix="/users",
    tags=["Users"]
)


async def reachable_user(
    user_id: int,
    service: UserService = Depends(get_user_service),
    scope: DataScope = Depends(get_data_scope),
) -> None:
    """Reject requests for a user outside the caller's company (404)."""
    await service._get_user(user_id, scope)


@router.post("/", response_model=UserResponse, status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_permission("users.create"))])
async def create_user(
    data: UserCreate,
    service: UserService = Depends(get_user_service),
    scope: DataScope = Depends(get_data_scope),
):
    return await service.create_user(data, scope=scope)

@router.patch(
    "/{user_id}",
    response_model=UserResponse,
)
async def update_user(
    user_id: int,
    data: UserUpdate,
    current_user=Depends(require_permission("users.update")),
    service: UserService = Depends(get_user_service),
    scope: DataScope = Depends(get_data_scope),
):
    return await service.update_user(
        user_id=user_id,
        data=data,
        current_user_id=current_user.id,
        scope=scope,
    )

@router.get("/", response_model=UserListResponse, dependencies=[Depends(require_permission("users.view"))])
async def list_users(
    search: str | None = Query(
        default=None,
        min_length=1,
    ),
    page: int = Query(
        default=1,
        ge=1,
    ),
    page_size: int = Query(
        default=20,
        ge=1,
        le=100,
    ),
    service: UserService = Depends(get_user_service),
    scope: DataScope = Depends(get_data_scope),
):
    return await service.get_users(
        search=search,
        page=page,
        page_size=page_size,
        scope=scope,
    )

@router.get("/{user_id}", response_model=UserResponse, dependencies=[Depends(require_permission("users.view")), Depends(reachable_user)])
async def get_user(user_id: int, service: UserService = Depends(get_user_service)):
    return await service.get_user(user_id)

@router.post(
    "/{user_id}/profile-image",
    response_model=UserResponse,
    dependencies=[
        Depends(require_permission("users.update")),
        Depends(reachable_user),
    ]
)
async def upload_profile_image(
    user_id: int,
    image: UploadFile = File(...),
    service: UserService = Depends(get_user_service)
):
    return await service.upload_profile_image(
        user_id=user_id,
        image=image
    )

@router.delete(
    "/{user_id}/profile-image",
    response_model= UserResponse,
    dependencies=[
        Depends(require_permission("users.update")),
        Depends(reachable_user),
    ]
)
async def remove_profile_image(
    user_id: int,
    service: UserService = Depends(get_user_service)
):
    return await service.remove_profile_image(user_id)

@router.delete(
    "/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_user(
    user_id: int,
    current_user=Depends(require_permission("users.delete")),
    service: UserService = Depends(get_user_service),
    _reachable: None = Depends(reachable_user),
):
    await service.delete_user(
        user_id,
        current_user_id=current_user.id,
    )
