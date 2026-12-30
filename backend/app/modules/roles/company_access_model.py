from sqlalchemy import Boolean, ForeignKey, SmallInteger, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.mixins import TimestampMixin


class DealAccess:
    """How much of a company's deals a role can see."""

    NONE = 0
    ASSIGNED = 1   # only the deals assigned to the user
    ALL = 2        # every deal of the company

    VALUES = (NONE, ASSIGNED, ALL)


class RoleCompanyAccess(Base, TimestampMixin):
    """What a role may see of one company's leads and deals.

    One row per (role, company).  A role with no row for a company sees
    nothing of that company.
    """

    __tablename__ = "role_company_access"

    __table_args__ = (
        UniqueConstraint(
            "role_id",
            "company_id",
            name="uq_role_company_access_role_company",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    role_id: Mapped[int] = mapped_column(
        ForeignKey("roles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    company_id: Mapped[int] = mapped_column(
        ForeignKey("companies.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    can_view_leads: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default="false",
    )

    deals_access: Mapped[int] = mapped_column(
        SmallInteger,
        nullable=False,
        default=DealAccess.NONE,
        server_default="0",
    )

    # See the company's unassigned deals and pick them up.
    can_view_queue: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default="false",
    )

    role = relationship("Role", back_populates="company_access")
