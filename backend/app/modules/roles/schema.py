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
