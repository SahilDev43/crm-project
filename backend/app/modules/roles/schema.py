from pydantic import BaseModel, ConfigDict, Field

from app.common.schemas import PatchSchema


class RoleCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=255)


class RoleUpdate(PatchSchema):
    NULLABLE_FIELDS = frozenset({"description"})

    name: str | None = Field(default=None, min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=255)


class RoleResponse(BaseModel):
    id: int
    name: str
    description: str | None

    model_config = ConfigDict(from_attributes=True)


class RoleCompanyAccessItem(BaseModel):
    """One line of a role's company access grid."""

    company_id: int
    can_view_leads: bool = False
    # 0 = no deals, 1 = only deals assigned to the user, 2 = all deals
    deals_access: int = Field(default=0, ge=0, le=2)
    can_view_queue: bool = False


class RoleCompanyAccessRow(RoleCompanyAccessItem):
    company_name: str


class RoleCompanyAccessUpdate(BaseModel):
    items: list[RoleCompanyAccessItem] = Field(default_factory=list, max_length=1000)
