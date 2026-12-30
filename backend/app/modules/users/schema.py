from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.common.schemas import PatchSchema


def _normalise_email(value: str | None) -> str | None:
    # Emails are compared case-insensitively everywhere, so store lowercase.
    return value.strip().lower() if isinstance(value, str) else value


class UserBase(BaseModel):
    first_name: str = Field(..., min_length=2, max_length=100)
    last_name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr = Field(..., max_length=100)
    phone: str | None = Field(default=None, max_length=20)

    _lower_email = field_validator("email", mode="before")(_normalise_email)

class UserCreate(UserBase):
    password: str = Field(..., min_length=8, max_length=128)
    company_id: int
    role_id: int | None = None

class UserUpdate(PatchSchema):
    NULLABLE_FIELDS = frozenset({"phone", "role_id"})

    first_name: str | None = Field(default=None, min_length=2, max_length=100)
    last_name: str | None = Field(default=None, min_length=2, max_length=100)
    email: EmailStr | None = Field(default=None, max_length=100)
    phone: str | None = Field(default=None, max_length=20)
    password: str | None = Field(default=None, min_length=8, max_length=128)
    role_id: int | None = None
    company_id: int | None = None
    is_active: bool | None = None

    _lower_email = field_validator("email", mode="before")(_normalise_email)

class UserResponse(BaseModel):
    first_name: str
    last_name: str
    email: str
    phone: str | None
    id: int
    role_id: int | None
    company_id: int | None
    profile_image: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

class UserListResponse(BaseModel):
    items: list[UserResponse]
    total: int
    page: int
    page_size: int
    total_pages: int