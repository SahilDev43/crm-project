from pydantic import Field

from app.modules.leads.schema import LeadBase

class PublicLeadCreate(LeadBase):
    external_lead_id: str | None = None

    # Optional. The API key already decides the company; when a sender also
    # passes company_id it must match, so a misconfigured form fails loudly.
    company_id: int | None = Field(default=None, ge=1)
