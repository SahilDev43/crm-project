import re
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

# Field keys that fill a column of the lead.  Any other key is a custom
# question; its answer is added to the lead's message.
STANDARD_FIELDS = {
    "first_name": "Name",
    "email": "Email",
    "phone": "Phone",
    "client_company_name": "Company name",
    "website_url": "Website",
    "message": "Message",
    "industry": "Industry",
    "interested": "Interested in",
    "city": "City",
    "country": "Country",
}

FIELD_TYPES = {"text", "email", "tel", "url", "textarea", "select"}


class FormField(BaseModel):
    key: str = Field(min_length=1, max_length=60)
    label: str = Field(min_length=1, max_length=120)
    type: str = "text"
    required: bool = False
    placeholder: str | None = Field(default=None, max_length=150)
    # Choices of a dropdown.
    options: list[str] = Field(default_factory=list, max_length=50)

    @field_validator("key")
    @classmethod
    def clean_key(cls, value: str) -> str:
        value = re.sub(r"[^a-z0-9_]", "_", value.strip().lower())
        return value or "field"

    @field_validator("type")
    @classmethod
    def known_type(cls, value: str) -> str:
        if value not in FIELD_TYPES:
            raise ValueError("Unknown field type")
        return value

    @field_validator("options")
    @classmethod
    def clean_options(cls, value: list[str]) -> list[str]:
        return [item.strip()[:120] for item in value if item and item.strip()]


class _FormBody(BaseModel):
    @field_validator("accent_color", check_fields=False)
    @classmethod
    def hex_colour(cls, value):
        if value is not None and not re.fullmatch(r"#[0-9a-fA-F]{6}", value):
            raise ValueError("Colour must look like #dc2626")
        return value

    @field_validator("redirect_url", check_fields=False)
    @classmethod
    def http_url(cls, value):
        if value is None or not value.strip():
            return None
        value = value.strip()
        if not re.match(r"^https?://", value, re.I):
            raise ValueError("Redirect link must start with http:// or https://")
        return value

    @field_validator("fields", check_fields=False)
    @classmethod
    def usable_fields(cls, value):
        if value is None:
            return value

        keys = [field.key for field in value]

        if len(keys) != len(set(keys)):
            raise ValueError("Each field can be added only once")

        if not {"first_name", "email", "phone"} & set(keys):
            raise ValueError("Add at least a name, email or phone field")

        for field in value:
            if field.type == "select" and not field.options:
                raise ValueError(f'Add choices to the "{field.label}" dropdown')

        return value


class FormCreate(_FormBody):
    company_id: int = Field(ge=1)
    name: str = Field(min_length=2, max_length=150)
    title: str | None = Field(default=None, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    fields: list[FormField] = Field(min_length=1, max_length=30)
    submit_label: str = Field(default="Submit", min_length=1, max_length=80)
    success_message: str = Field(
        default="Thank you! We will get back to you shortly.",
        min_length=1,
        max_length=500,
    )
    redirect_url: str | None = Field(default=None, max_length=500)
    accent_color: str = "#dc2626"
    tag: str | None = Field(default=None, max_length=100)
    is_active: bool = True


class FormUpdate(_FormBody):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    title: str | None = Field(default=None, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    fields: list[FormField] | None = Field(
        default=None, min_length=1, max_length=30
    )
    submit_label: str | None = Field(default=None, min_length=1, max_length=80)
    success_message: str | None = Field(
        default=None, min_length=1, max_length=500
    )
    redirect_url: str | None = Field(default=None, max_length=500)
    accent_color: str | None = None
    tag: str | None = Field(default=None, max_length=100)
    is_active: bool | None = None


class FormResponse(BaseModel):
    id: int
    company_id: int
    company_name: str
    name: str
    public_key: str
    title: str | None
    description: str | None
    fields: list[FormField]
    submit_label: str
    success_message: str
    redirect_url: str | None
    accent_color: str
    tag: str | None
    is_active: bool
    lead_count: int
    last_lead_at: datetime | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
