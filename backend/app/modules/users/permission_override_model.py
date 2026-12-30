from sqlalchemy import Boolean, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.mixins import TimestampMixin


class UserPermissionOverride(Base, TimestampMixin):
    """One permission set for a single person, apart from their role.

    ``granted`` true gives the person a permission their role lacks;
    false takes away one their role has.  A person with no rows here has
    exactly their role's permissions.
    """

    __tablename__ = "user_permission_overrides"

    __table_args__ = (
        UniqueConstraint(
            "user_id", "permission_id", name="uq_user_permission_override"
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    permission_id: Mapped[int] = mapped_column(
        ForeignKey("permissions.id", ondelete="CASCADE"),
        nullable=False,
    )

    granted: Mapped[bool] = mapped_column(Boolean, nullable=False)

    permission = relationship("Permission", lazy="joined")
