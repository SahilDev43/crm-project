from datetime import date, datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, Field, field_validator, model_validator
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.common.access import DataScope, get_data_scope
from app.common.dependencies import get_db
from app.common.exceptions import AppException
from app.core.jwt import get_current_user
from app.modules.leaves.model import LEAVE_STATUSES, LEAVE_TYPES, LeaveRequest
from app.modules.permissions.dependencies import require_permission
from app.modules.users.model import User

router = APIRouter(prefix="/leaves", tags=["Leaves"])


class LeaveNotFoundError(AppException):
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Leave request not found"


class LeaveRuleError(AppException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "This leave request cannot be changed"


class LeaveCreate(BaseModel):
    leave_type: str
    start_date: date
    end_date: date
    half_day: bool = False
    reason: str | None = Field(default=None, max_length=2000)

    @field_validator("leave_type")
    @classmethod
    def known_type(cls, value: str) -> str:
        if value not in LEAVE_TYPES:
            raise ValueError("Unknown leave type")
        return value

    @model_validator(mode="after")
    def check_dates(self):
        if self.end_date < self.start_date:
            raise ValueError("The last day cannot be before the first day")

        if (self.end_date - self.start_date).days > 365:
            raise ValueError("A leave request can cover at most one year")

        if self.half_day and self.start_date != self.end_date:
            raise ValueError("A half day can only be taken on a single day")

        return self


class LeaveReview(BaseModel):
    status: str
    note: str | None = Field(default=None, max_length=500)

    @field_validator("status")
    @classmethod
    def decision(cls, value: str) -> str:
        if value not in ("approved", "rejected"):
            raise ValueError("Choose approved or rejected")
        return value


class LeaveResponse(BaseModel):
    id: int
    user_id: int
    user_name: str
    leave_type: str
    start_date: date
    end_date: date
    half_day: bool
    days: Decimal
    reason: str | None
    status: str
    reviewed_by: int | None
    reviewer_name: str | None
    reviewed_at: datetime | None
    review_note: str | None
    created_at: datetime


async def _out(db: AsyncSession, leaves: list[LeaveRequest]) -> list[dict]:
    ids = {leave.user_id for leave in leaves} | {
        leave.reviewed_by for leave in leaves if leave.reviewed_by
    }

    names = {}

    if ids:
        for user in (await db.execute(
            select(User).where(User.id.in_(ids))
        )).scalars().all():
            names[user.id] = f"{user.first_name} {user.last_name}"

    return [
        {
            "id": leave.id,
            "user_id": leave.user_id,
            "user_name": names.get(leave.user_id, "Deleted user"),
            "leave_type": leave.leave_type,
            "start_date": leave.start_date,
            "end_date": leave.end_date,
            "half_day": leave.half_day,
            "days": leave.days,
            "reason": leave.reason,
            "status": leave.status,
            "reviewed_by": leave.reviewed_by,
            "reviewer_name": names.get(leave.reviewed_by),
            "reviewed_at": leave.reviewed_at,
            "review_note": leave.review_note,
            "created_at": leave.created_at,
        }
        for leave in leaves
    ]


@router.get("/mine", response_model=list[LeaveResponse])
async def my_leaves(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Everyone can see their own leave requests."""

    leaves = (await db.execute(
        select(LeaveRequest)
        .where(LeaveRequest.user_id == current_user.id)
        .order_by(LeaveRequest.start_date.desc(), LeaveRequest.id.desc())
    )).scalars().all()

    return await _out(db, list(leaves))


@router.post("", response_model=LeaveResponse, status_code=status.HTTP_201_CREATED)
async def apply_for_leave(
    data: LeaveCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Everyone can ask for leave for themselves."""

    clash = (await db.execute(
        select(LeaveRequest.id).where(
            LeaveRequest.user_id == current_user.id,
            LeaveRequest.status.in_(("pending", "approved")),
            LeaveRequest.start_date <= data.end_date,
            LeaveRequest.end_date >= data.start_date,
        ).limit(1)
    )).scalar_one_or_none()

    if clash is not None:
        raise LeaveRuleError(
            "You already have a leave request covering these dates"
        )

    days = (
        Decimal("0.5")
        if data.half_day
        else Decimal((data.end_date - data.start_date).days + 1)
    )

    leave = LeaveRequest(
        user_id=current_user.id,
        leave_type=data.leave_type,
        start_date=data.start_date,
        end_date=data.end_date,
        half_day=data.half_day,
        days=days,
        reason=(data.reason or "").strip() or None,
        status="pending",
    )

    db.add(leave)
    await db.commit()
    await db.refresh(leave)

    return (await _out(db, [leave]))[0]


@router.post("/{leave_id}/cancel", response_model=LeaveResponse)
async def cancel_leave(
    leave_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    leave = await db.get(LeaveRequest, leave_id)

    if not leave or leave.user_id != current_user.id:
        raise LeaveNotFoundError()

    if leave.status == "pending":
        pass
    elif leave.status == "approved" and leave.start_date > date.today():
        pass
    else:
        raise LeaveRuleError(
            "Only pending requests, or approved leave that has not started, "
            "can be cancelled"
        )

    leave.status = "cancelled"
    await db.commit()
    await db.refresh(leave)

    return (await _out(db, [leave]))[0]


@router.get(
    "",
    response_model=list[LeaveResponse],
    dependencies=[Depends(require_permission("leaves.view"))],
)
async def all_leaves(
    status_filter: str | None = Query(default=None, alias="status"),
    scope: DataScope = Depends(get_data_scope),
    db: AsyncSession = Depends(get_db),
):
    """Everyone's requests, for people who manage leave."""

    query = (
        select(LeaveRequest)
        .join(User, User.id == LeaveRequest.user_id)
        .where(User.is_deleted.is_(False))
    )

    # Without "see every company", only colleagues of the same company.
    if scope.company_id is not None:
        query = query.where(User.company_id == scope.company_id)

    if status_filter in LEAVE_STATUSES:
        query = query.where(LeaveRequest.status == status_filter)

    leaves = (await db.execute(
        query.order_by(LeaveRequest.start_date.desc(), LeaveRequest.id.desc())
        .limit(500)
    )).scalars().all()

    return await _out(db, list(leaves))


@router.post(
    "/{leave_id}/review",
    response_model=LeaveResponse,
    dependencies=[Depends(require_permission("leaves.approve"))],
)
async def review_leave(
    leave_id: int,
    data: LeaveReview,
    current_user: User = Depends(get_current_user),
    scope: DataScope = Depends(get_data_scope),
    db: AsyncSession = Depends(get_db),
):
    leave = await db.get(LeaveRequest, leave_id)

    if not leave:
        raise LeaveNotFoundError()

    owner = await db.get(User, leave.user_id)

    if not owner or (
        scope.company_id is not None and owner.company_id != scope.company_id
    ):
        raise LeaveNotFoundError()

    if leave.user_id == current_user.id:
        raise LeaveRuleError("You cannot decide on your own leave request")

    if leave.status != "pending":
        raise LeaveRuleError("This request has already been decided")

    leave.status = data.status
    leave.reviewed_by = current_user.id
    leave.reviewed_at = datetime.now(timezone.utc)
    leave.review_note = (data.note or "").strip() or None

    await db.commit()
    await db.refresh(leave)

    return (await _out(db, [leave]))[0]
