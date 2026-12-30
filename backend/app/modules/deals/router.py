from fastapi import APIRouter, Depends, status, Query

from app.common.access import (
    DataScope,
    get_data_scope,
    require_any_permission,
)
from app.core.jwt import get_current_user
from app.modules.deals.dependencies import get_deal_service
from app.modules.deals.schema import (
    DealCreate,
    DealUpdate,
    DealResponse,
    DealAssign,
    DealStatusUpdate,
    DealStatusResponse,
    DealMasterDataResponse,
    DealCommentCreate,
    DealFeedResponse,
    DealAssignableUser,
)
from app.modules.deals.service import DealService
from app.modules.deals.schema import DealListResponse
from app.modules.permissions.dependencies import require_permission

router = APIRouter(
    prefix="/deals",
    tags=["Deals"],
)

# ``deals.view`` opens the Deals area; which companies' deals a user then
# sees (all, only their own, the unassigned queue) comes from the scope.
can_view_deals = require_permission("deals.view")


@router.post(
    "",
    response_model=DealResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[
        Depends(require_permission("deals.create"))
    ],
)
async def create_deal(
    data: DealCreate,
    service: DealService = Depends(get_deal_service),
    current_user=Depends(get_current_user),
    scope: DataScope = Depends(get_data_scope),
):
    return await service.create_deal(
        data=data,
        current_user_id=current_user.id,
        scope=scope,
    )


@router.get(
    "",
    response_model=DealListResponse,
    dependencies=[
        Depends(can_view_deals)
    ],
)
async def get_deals(
    company_id: int | None = Query(
        default=None
    ),
    deal_status_id: int | None = Query(
        default=None
    ),
    platform_id: int | None = Query(
        default=None
    ),
    project_type_id: int | None = Query(
        default=None
    ),
    assigned_to: int | None = Query(
        default=None
    ),
    unassigned: bool = Query(
        default=False,
        description="Only deals nobody has picked up yet",
    ),
    search: str | None = Query(
        default=None,
        min_length=1
    ),
    page: int = Query(
        default=1,
        ge=1,
    ),
    page_size: int = Query(
        default=10,
        ge=1,
        le=100,
    ),
    service: DealService = Depends(
        get_deal_service
    ),
    scope: DataScope = Depends(get_data_scope),
):

    return await service.get_deals(
        company_id=company_id,
        deal_status_id=deal_status_id,
        platform_id=platform_id,
        project_type_id=project_type_id,
        assigned_to=assigned_to,
        search=search,
        page=page,
        page_size=page_size,
        scope=scope,
        unassigned=unassigned,
    )


@router.get(
    "/statuses",
    response_model=list[DealStatusResponse],
    dependencies=[
        Depends(can_view_deals)
    ],
)
async def get_deal_statuses(
    service: DealService = Depends(get_deal_service),
):
    return await service.get_deal_statuses()


@router.get("/project-types", response_model=list[DealMasterDataResponse], dependencies=[Depends(can_view_deals)])
async def get_project_types(service: DealService = Depends(get_deal_service)):
    return await service.get_project_types()


@router.get("/platforms", response_model=list[DealMasterDataResponse], dependencies=[Depends(can_view_deals)])
async def get_platforms(service: DealService = Depends(get_deal_service)):
    return await service.get_platforms()


@router.get(
    "/assignable-users",
    response_model=list[DealAssignableUser],
    dependencies=[
        Depends(require_any_permission(
            "deals.assign", "deals.create", "lead_assignments.manage"
        ))
    ],
)
async def get_assignable_users(
    company_id: int = Query(...),
    scope: DataScope = Depends(get_data_scope),
    service: DealService = Depends(get_deal_service),
):
    """People a deal of this company can be assigned to."""
    visible = scope.visible_company_ids()

    if visible is not None and company_id not in visible:
        return []

    return await service.get_assignable_users(company_id)


@router.post(
    "/{deal_id}/accept",
    response_model=DealResponse,
    dependencies=[Depends(can_view_deals)],
)
async def accept_deal(
    deal_id: int,
    service: DealService = Depends(get_deal_service),
    current_user=Depends(get_current_user),
    scope: DataScope = Depends(get_data_scope),
):
    """Take an unassigned deal for yourself."""
    return await service.accept_deal(
        deal_id=deal_id,
        current_user_id=current_user.id,
        scope=scope,
    )


@router.get(
    "/{deal_id}/feed",
    response_model=list[DealFeedResponse],
    dependencies=[Depends(can_view_deals)],
)
async def get_deal_feed(
    deal_id: int,
    service: DealService = Depends(get_deal_service),
    scope: DataScope = Depends(get_data_scope),
):
    return await service.get_feed(deal_id, scope=scope)


@router.post(
    "/{deal_id}/comments",
    response_model=DealResponse,
    dependencies=[Depends(require_permission("deals.update"))],
)
async def add_deal_comment(
    deal_id: int,
    data: DealCommentCreate,
    service: DealService = Depends(get_deal_service),
    current_user=Depends(get_current_user),
    scope: DataScope = Depends(get_data_scope),
):
    await service.add_comment(
        deal_id, data.content, current_user.id, scope=scope
    )
    return await service.get_deal(deal_id, scope=scope)

@router.patch(
    "/{deal_id}/assign",
    response_model=DealResponse,
    dependencies=[
    Depends(require_permission("deals.assign"))
]
)

async def assign_deal(
    deal_id: int,
    data: DealAssign,
    service: DealService = Depends(get_deal_service),
    current_user= Depends(get_current_user),
    scope: DataScope = Depends(get_data_scope),
):

    return await service.assign_deal(
        deal_id=deal_id,
        assigned_to=data.assigned_to,
        current_user_id=current_user.id,
        scope=scope,
    )

@router.patch(
    "/{deal_id}/status",
    response_model=DealResponse,
    dependencies=[
        Depends(require_permission("deals.change_status"))
    ],   
)
async def update_deal_status(
    deal_id: int,
    data: DealStatusUpdate,
    service: DealService = Depends(get_deal_service),
    current_user=Depends(get_current_user),
    scope: DataScope = Depends(get_data_scope),
):
    return await service.update_deal_status(
        deal_id=deal_id,
        deal_status_id=data.deal_status_id,
        current_user_id=current_user.id,
        scope=scope,
    )

@router.get(
    "/{deal_id}",
    response_model=DealResponse,
    dependencies=[
        Depends(can_view_deals)
    ],
)
async def get_deal(
    deal_id: int,
    service: DealService = Depends(get_deal_service),
    scope: DataScope = Depends(get_data_scope),
):
    return await service.get_deal(
        deal_id=deal_id,
        scope=scope,
    )

@router.patch(
    "/{deal_id}",
    response_model=DealResponse,
    dependencies=[
    Depends(require_permission("deals.update"))
]
)
async def update_deal(
    deal_id: int,
    data: DealUpdate,
    service: DealService = Depends(get_deal_service),
    current_user=Depends(get_current_user),
    scope: DataScope = Depends(get_data_scope),
):
    return await service.update_deal(
        deal_id=deal_id,
        data=data,
        current_user_id=current_user.id,
        scope=scope,
    )


@router.delete(
    "/{deal_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[
        Depends(require_permission("deals.delete"))
    ],
)
async def delete_deal(
    deal_id: int,
    service: DealService = Depends(get_deal_service),
    scope: DataScope = Depends(get_data_scope),
):
    await service.delete_deal(deal_id, scope=scope)
