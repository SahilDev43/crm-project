from datetime import datetime

from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class DealBase(BaseModel):
    title: str = Field(min_length=1)
    client_name: str = Field(min_length=1, max_length=255)

    project_type_id: int | None = None
    platform_id: int | None = None
    deal_status_id: int

    platform_external_id: str | None = Field(default=None, max_length=255)
    job_description: str | None = None
    url: str | None = Field(default=None, max_length=500)

    client_email: str | None = Field(default=None, max_length=255)
    client_phone: str | None = Field(default=None, max_length=255)

    contact_email: str | None = Field(default=None, max_length=255)
    contact_phone: str | None = Field(default=None, max_length=255)
    contact_description: str | None = None

    budget: str | None = Field(default=None, max_length=255)
    meeting_time: str | None = Field(default=None, max_length=255)

    company_id: int

    lead_id: int | None = None
    external_lead_id: str | None = Field(default=None, max_length=100)

    accepted_by: int | None = None
    assigned_to: int | None = None
    status_meeting_by_user_id: int | None = None

    status: int = 1
    type: int = 0


class DealCreate(DealBase):
    pass


class DealUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1)
    client_name: str | None = Field(default=None, min_length=1, max_length=255)

    project_type_id: int | None = None
    platform_id: int | None = None
    deal_status_id: int | None = None

    platform_external_id: str | None = Field(default=None, max_length=255)
    job_description: str | None = None
    url: str | None = Field(default=None, max_length=500)

    client_email: str | None = Field(default=None, max_length=255)
    client_phone: str | None = Field(default=None, max_length=255)

    contact_email: str | None = Field(default=None, max_length=255)
    contact_phone: str | None = Field(default=None, max_length=255)
    contact_description: str | None = None

    budget: str | None = Field(default=None, max_length=255)
    meeting_time: str | None = Field(default=None, max_length=255)

    company_id: int | None = None

    lead_id: int | None = None
    external_lead_id: str | None = Field(default=None, max_length=100)

    accepted_by: int | None = None
    assigned_to: int | None = None
    status_meeting_by_user_id: int | None = None

    status: int | None = None
    type: int | None = None


class DealResponse(DealBase):
    id: int

    # Empty for deals made automatically from a website lead.
    created_by: int | None = None
    updated_by: int | None = None

    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

class DealListResponse(BaseModel):
    items: list[DealResponse]
    total: int
    page: int
    page_size: int
    total_pages: int

class DealAssign(BaseModel):
    assigned_to : int

class DealStatusUpdate(BaseModel):
    deal_status_id: int


class DealStatusResponse(BaseModel):
    id: int
    name: str
    code: str
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class DealMasterDataResponse(BaseModel):
    id: int
    name: str

    model_config = ConfigDict(from_attributes=True)


class DealCommentCreate(BaseModel):
    content: str = Field(min_length=1, max_length=5000)


class DealFeedResponse(BaseModel):
    id: int
    deal_id: int
    user_id: int | None
    actor_name: str | None
    event_type: str
    content: str
    metadata_json: dict[str, Any] | None
    created_at: datetime
    updated_at: datetime



class DealAssignableUser(BaseModel):
    id: int
    first_name: str
    last_name: str
    email: str
