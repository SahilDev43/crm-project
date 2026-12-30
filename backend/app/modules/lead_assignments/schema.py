from datetime import time

from pydantic import BaseModel, ConfigDict, Field, model_validator


class LeadAssignmentRuleCreate(BaseModel):
    company_id: int = Field(ge=1)
    user_id: int = Field(ge=1)
    # ISO weekdays, 1 = Monday ... 7 = Sunday; one rule is made per day.
    days: list[int] = Field(min_length=1, max_length=7)
    start_time: time
    end_time: time

    @model_validator(mode="after")
    def check(self):
        if any(day < 1 or day > 7 for day in self.days):
            raise ValueError("Days must be between 1 (Monday) and 7 (Sunday)")

        if self.start_time == self.end_time:
            raise ValueError("Start time and end time cannot be the same")

        return self


class LeadAssignmentRuleUpdate(BaseModel):
    user_id: int | None = Field(default=None, ge=1)
    day_of_week: int | None = Field(default=None, ge=1, le=7)
    start_time: time | None = None
    end_time: time | None = None
    is_active: bool | None = None


class LeadAssignmentRuleResponse(BaseModel):
    id: int
    company_id: int
    company_name: str
    user_id: int
    user_name: str
    day_of_week: int
    start_time: time
    end_time: time
    is_active: bool
    # False when the person can no longer take this company's deals
    # (inactive, or their role lost access); the rule is then skipped.
    user_eligible: bool

    model_config = ConfigDict(from_attributes=True)


class LeadAssignmentSettingUpdate(BaseModel):
    auto_create_deals: bool
    default_assignee_id: int | None = Field(default=None, ge=1)


class LeadAssignmentSettingResponse(BaseModel):
    company_id: int
    company_name: str
    auto_create_deals: bool
    default_assignee_id: int | None
    default_assignee_name: str | None
