from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.common.schemas import PatchSchema


class TeamBase(BaseModel):
    company_id: int
    name: str = Field(..., min_length=1, max_length=255)
    description: str | None = None
    is_active: bool = True


class TeamCreate(TeamBase):
    pass


class TeamUpdate(PatchSchema):
    NULLABLE_FIELDS = frozenset({"description"})

    name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    is_active: bool | None = None


class TeamMemberCreate(BaseModel):
    user_id: int
    is_team_lead: bool = False


class TeamMemberResponse(BaseModel):
    id: int
    team_id: int
    user_id: int
    is_team_lead: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(
        from_attributes=True
    )


class TeamResponse(TeamBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(
        from_attributes=True
    )


class TeamListResponse(BaseModel):
    items: list[TeamResponse]
    total: int