from typing import ClassVar

from pydantic import BaseModel, model_validator


class PatchSchema(BaseModel):
    """Base class for PATCH request bodies.

    Every field of an update schema is optional, so a client may send an
    explicit ``null``.  For columns that cannot be NULL that would reach the
    database and fail, so such keys are dropped and treated as "not sent".
    Fields that may really be cleared are listed in ``NULLABLE_FIELDS``.
    """

    NULLABLE_FIELDS: ClassVar[frozenset[str]] = frozenset()

    @model_validator(mode="before")
    @classmethod
    def _drop_null_for_required_columns(cls, data):
        if not isinstance(data, dict):
            return data

        return {
            key: value
            for key, value in data.items()
            if value is not None or key in cls.NULLABLE_FIELDS
        }
