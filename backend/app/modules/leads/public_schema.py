from pydantic import Field, model_validator

from app.modules.leads.schema import LeadBase

class PublicLeadCreate(LeadBase):
    external_lead_id: str | None = Field(default=None, max_length=100)

    message: str | None = Field(default=None, max_length=5000)

    # Optional. The API key already decides the company; when a sender also
    # passes company_id it must match, so a misconfigured form fails loudly.
    company_id: int | None = Field(default=None, ge=1)

    @model_validator(mode="after")
    def require_contact_detail(self):
        if not any(
            value and str(value).strip()
            for value in (self.first_name, self.email, self.phone)
        ):
            raise ValueError(
                "At least one of first_name, email or phone is required"
            )

        return self
