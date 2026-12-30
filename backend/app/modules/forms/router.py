from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.common.access import DataScope, get_data_scope
from app.common.dependencies import get_db
from app.db.dependencies import get_uow
from app.db.unit_of_work import UnitOfWork
from app.modules.forms.schema import FormCreate, FormResponse, FormUpdate
from app.modules.forms.service import FormService
from app.modules.permissions.dependencies import require_permission

router = APIRouter(prefix="/forms", tags=["Forms"])

can_view = require_permission("forms.view")
can_manage = require_permission("forms.manage")


def get_form_service(
    db: AsyncSession = Depends(get_db),
    uow: UnitOfWork = Depends(get_uow),
) -> FormService:
    return FormService(db=db, uow=uow)


@router.get("", response_model=list[FormResponse], dependencies=[Depends(can_view)])
async def get_forms(
    scope: DataScope = Depends(get_data_scope),
    service: FormService = Depends(get_form_service),
):
    return await service.get_forms(scope)


@router.post(
    "",
    response_model=FormResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(can_manage)],
)
async def create_form(
    data: FormCreate,
    scope: DataScope = Depends(get_data_scope),
    service: FormService = Depends(get_form_service),
):
    return await service.create_form(data, scope)


@router.get(
    "/{form_id}", response_model=FormResponse, dependencies=[Depends(can_view)]
)
async def get_form(
    form_id: int,
    scope: DataScope = Depends(get_data_scope),
    service: FormService = Depends(get_form_service),
):
    return await service.get_form(form_id, scope)


@router.patch(
    "/{form_id}", response_model=FormResponse, dependencies=[Depends(can_manage)]
)
async def update_form(
    form_id: int,
    data: FormUpdate,
    scope: DataScope = Depends(get_data_scope),
    service: FormService = Depends(get_form_service),
):
    return await service.update_form(form_id, data, scope)


@router.delete(
    "/{form_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(can_manage)],
)
async def delete_form(
    form_id: int,
    scope: DataScope = Depends(get_data_scope),
    service: FormService = Depends(get_form_service),
):
    await service.delete_form(form_id, scope)
