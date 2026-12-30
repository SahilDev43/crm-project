from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.common.access import DataScope, get_data_scope
from app.common.dependencies import get_db
from app.modules.permissions.dependencies import require_permission
from app.db.dependencies import get_uow
from app.db.unit_of_work import UnitOfWork
from app.modules.lead_assignments.schema import (
    LeadAssignmentRuleCreate,
    LeadAssignmentRuleResponse,
    LeadAssignmentRuleUpdate,
    LeadAssignmentSettingResponse,
    LeadAssignmentSettingUpdate,
)
from app.modules.lead_assignments.service import LeadAssignmentService

router = APIRouter(prefix="/lead-assignments", tags=["Lead Assignment"])

can_view = require_permission("lead_assignments.view")
can_manage = require_permission("lead_assignments.manage")


def get_service(
    db: AsyncSession = Depends(get_db),
    uow: UnitOfWork = Depends(get_uow),
) -> LeadAssignmentService:
    return LeadAssignmentService(db=db, uow=uow)


@router.get(
    "/settings",
    response_model=list[LeadAssignmentSettingResponse],
    dependencies=[Depends(can_view)],
)
async def get_settings(
    scope: DataScope = Depends(get_data_scope),
    service: LeadAssignmentService = Depends(get_service),
):
    """Per company: are deals created automatically, and who gets them
    when nobody is on shift."""
    return await service.get_settings(scope)


@router.put(
    "/settings/{company_id}",
    response_model=LeadAssignmentSettingResponse,
    dependencies=[Depends(can_manage)],
)
async def update_setting(
    company_id: int,
    data: LeadAssignmentSettingUpdate,
    scope: DataScope = Depends(get_data_scope),
    service: LeadAssignmentService = Depends(get_service),
):
    return await service.update_setting(company_id, data, scope)


@router.get(
    "",
    response_model=list[LeadAssignmentRuleResponse],
    dependencies=[Depends(can_view)],
)
async def get_rules(
    company_id: int | None = Query(default=None),
    scope: DataScope = Depends(get_data_scope),
    service: LeadAssignmentService = Depends(get_service),
):
    return await service.get_rules(scope, company_id)


@router.post(
    "",
    response_model=list[LeadAssignmentRuleResponse],
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(can_manage)],
)
async def create_rules(
    data: LeadAssignmentRuleCreate,
    scope: DataScope = Depends(get_data_scope),
    service: LeadAssignmentService = Depends(get_service),
):
    """One shift on one or more weekdays; a rule is made per day."""
    return await service.create_rules(data, scope)


@router.patch(
    "/{rule_id}",
    response_model=LeadAssignmentRuleResponse,
    dependencies=[Depends(can_manage)],
)
async def update_rule(
    rule_id: int,
    data: LeadAssignmentRuleUpdate,
    scope: DataScope = Depends(get_data_scope),
    service: LeadAssignmentService = Depends(get_service),
):
    return await service.update_rule(rule_id, data, scope)


@router.delete(
    "/{rule_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(can_manage)],
)
async def delete_rule(
    rule_id: int,
    scope: DataScope = Depends(get_data_scope),
    service: LeadAssignmentService = Depends(get_service),
):
    await service.delete_rule(rule_id, scope)
