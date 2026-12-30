from typing import Any

from sqlalchemy import JSON, Boolean, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.mixins import TimestampMixin


class LeadForm(Base, TimestampMixin):
    """A lead capture form built in the CRM and embedded on a website.

    The website only carries a snippet with ``public_key``; the fields,
    texts and colours live here, so a form is changed in the CRM without
    touching the website again.
    """

    __tablename__ = "lead_forms"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    company_id: Mapped[int] = mapped_column(
        ForeignKey("companies.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    name: Mapped[str] = mapped_column(String(150), nullable=False)

    # Random token used in the embed snippet; identifies the form publicly.
    public_key: Mapped[str] = mapped_column(
        String(64), nullable=False, unique=True, index=True
    )

    # Shown above the fields; both optional.
    title: Mapped[str | None] = mapped_column(String(200), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    # [{key, label, type, required, placeholder, options}]
    fields: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )

    submit_label: Mapped[str] = mapped_column(
        String(80), nullable=False, default="Submit"
    )
    success_message: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
        default="Thank you! We will get back to you shortly.",
    )
    # Where the visitor is sent after submitting; empty shows the message.
    redirect_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    accent_color: Mapped[str] = mapped_column(
        String(9), nullable=False, default="#dc2626"
    )

    # Stored on every lead this form creates.
    tag: Mapped[str | None] = mapped_column(String(100), nullable=True)

    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )
