from datetime import time

from sqlalchemy import Boolean, ForeignKey, SmallInteger, Time
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.mixins import TimestampMixin


class LeadAssignmentRule(Base, TimestampMixin):
    """Who gets a company's new website leads, and when.

    One row is one shift: a person, a weekday and a time window in the
    business timezone.  A window whose end is earlier than its start runs
    past midnight into the next day.
    """

    __tablename__ = "lead_assignment_rules"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    company_id: Mapped[int] = mapped_column(
        ForeignKey("companies.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # ISO weekday: 1 = Monday ... 7 = Sunday
    day_of_week: Mapped[int] = mapped_column(SmallInteger, nullable=False)

    start_time: Mapped[time] = mapped_column(Time, nullable=False)

    end_time: Mapped[time] = mapped_column(Time, nullable=False)

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default="true",
    )


class LeadAssignmentSetting(Base, TimestampMixin):
    """Per-company switches for turning website leads into deals."""

    __tablename__ = "lead_assignment_settings"

    company_id: Mapped[int] = mapped_column(
        ForeignKey("companies.id", ondelete="CASCADE"),
        primary_key=True,
    )

    # Create a deal for every new website lead.
    auto_create_deals: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default="true",
    )

    # Gets the deal when no shift covers the moment the lead arrives.
    default_assignee_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
