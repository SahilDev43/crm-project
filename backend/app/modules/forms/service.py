import re
import secrets

from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.common.exceptions import (
    CompanyNotFoundError,
    FormNotFoundError,
    FormSubmissionError,
)
from app.common.scope import DataScope
from app.db.unit_of_work import UnitOfWork
from app.modules.companies.model import Company
from app.modules.forms.model import LeadForm
from app.modules.forms.schema import STANDARD_FIELDS, FormCreate, FormUpdate
from app.modules.leads.model import Lead
from app.modules.leads.public_schema import PublicLeadCreate

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$")


class FormService:

    def __init__(self, db: AsyncSession, uow: UnitOfWork):
        self.db = db
        self.uow = uow

    # ---- helpers -------------------------------------------------------

    async def _companies(self, scope: DataScope) -> dict[int, Company]:
        query = select(Company).where(Company.is_deleted.is_(False))

        visible = scope.visible_company_ids()

        if visible is not None:
            query = query.where(Company.id.in_(visible))

        companies = (await self.db.execute(query)).scalars().all()

        return {company.id: company for company in companies}

    async def _stats(self, form_ids: list[int]) -> dict[int, tuple]:
        if not form_ids:
            return {}

        rows = (await self.db.execute(
            select(
                Lead.form_id,
                func.count(Lead.id),
                func.max(Lead.created_at),
            )
            .where(Lead.form_id.in_(form_ids), Lead.is_deleted.is_(False))
            .group_by(Lead.form_id)
        )).all()

        return {form_id: (count, last) for form_id, count, last in rows}

    @staticmethod
    def _out(form: LeadForm, company: Company, stats: dict) -> dict:
        count, last = stats.get(form.id, (0, None))

        return {
            "id": form.id,
            "company_id": form.company_id,
            "company_name": company.name,
            "name": form.name,
            "public_key": form.public_key,
            "title": form.title,
            "description": form.description,
            "fields": form.fields or [],
            "submit_label": form.submit_label,
            "success_message": form.success_message,
            "redirect_url": form.redirect_url,
            "accent_color": form.accent_color,
            "tag": form.tag,
            "is_active": form.is_active,
            "lead_count": count,
            "last_lead_at": last,
            "created_at": form.created_at,
        }

    async def _form(self, form_id: int, scope: DataScope):
        form = await self.db.get(LeadForm, form_id)
        companies = await self._companies(scope)

        if not form or form.company_id not in companies:
            raise FormNotFoundError()

        return form, companies[form.company_id]

    # ---- managing forms ------------------------------------------------

    async def get_forms(self, scope: DataScope) -> list[dict]:
        companies = await self._companies(scope)

        if not companies:
            return []

        forms = (await self.db.execute(
            select(LeadForm)
            .where(LeadForm.company_id.in_(companies.keys()))
            .order_by(LeadForm.id.desc())
        )).scalars().all()

        stats = await self._stats([form.id for form in forms])

        return [
            self._out(form, companies[form.company_id], stats)
            for form in forms
        ]

    async def get_form(self, form_id: int, scope: DataScope) -> dict:
        form, company = await self._form(form_id, scope)

        return self._out(form, company, await self._stats([form.id]))

    async def create_form(self, data: FormCreate, scope: DataScope) -> dict:
        company = (await self._companies(scope)).get(data.company_id)

        if not company:
            raise CompanyNotFoundError()

        values = data.model_dump()
        values["fields"] = [field.model_dump() for field in data.fields]

        form = LeadForm(**values, public_key=secrets.token_urlsafe(18))

        async with self.uow:
            self.db.add(form)
            await self.db.flush()

        await self.db.refresh(form)

        return self._out(form, company, {})

    async def update_form(
        self,
        form_id: int,
        data: FormUpdate,
        scope: DataScope,
    ) -> dict:
        form, company = await self._form(form_id, scope)

        changes = data.model_dump(exclude_unset=True)

        if data.fields is not None:
            changes["fields"] = [field.model_dump() for field in data.fields]

        # These columns cannot be empty; a null means "leave as it is".
        for key in (
            "name", "fields", "submit_label", "success_message",
            "accent_color", "is_active",
        ):
            if key in changes and changes[key] is None:
                del changes[key]

        async with self.uow:
            for key, value in changes.items():
                setattr(form, key, value)

            await self.db.flush()

        await self.db.refresh(form)

        return self._out(form, company, await self._stats([form.id]))

    async def delete_form(self, form_id: int, scope: DataScope) -> None:
        form, _ = await self._form(form_id, scope)

        async with self.uow:
            await self.db.delete(form)
            await self.db.flush()

    # ---- the public side -----------------------------------------------

    async def get_public_form(self, public_key: str) -> LeadForm:
        form = (await self.db.execute(
            select(LeadForm).where(LeadForm.public_key == public_key)
        )).scalar_one_or_none()

        if not form or not form.is_active:
            raise FormNotFoundError()

        return form

    def build_lead(
        self,
        form: LeadForm,
        answers: dict,
        meta: dict,
    ) -> PublicLeadCreate:
        """Check a submission against the form and turn it into a lead."""

        values: dict[str, str] = {}
        extra_lines: list[str] = []

        for field in form.fields or []:
            key, label = field["key"], field["label"]
            raw = answers.get(key)
            value = str(raw).strip() if raw is not None else ""

            if not value:
                if field.get("required"):
                    raise FormSubmissionError(f"{label} is required")
                continue

            kind = field.get("type", "text")

            if kind == "email" or key == "email":
                if not EMAIL_PATTERN.match(value):
                    raise FormSubmissionError(
                        "Please enter a valid email address"
                    )

            if kind == "select" and value not in (field.get("options") or []):
                raise FormSubmissionError(f"Choose one of the {label} options")

            if key in STANDARD_FIELDS:
                limit = {"message": 5000, "first_name": 100, "phone": 50}
                values[key] = value[:limit.get(key, 255)]
            else:
                extra_lines.append(f"{label}: {value[:1000]}")

        if not any(values.get(key) for key in ("first_name", "email", "phone")):
            raise FormSubmissionError("Please fill in your contact details")

        # Answers to custom questions travel with the message.
        if extra_lines:
            message = values.get("message", "")
            values["message"] = (
                (message + "\n\n" if message else "") + "\n".join(extra_lines)
            )[:5000]

        def short(value, limit=255):
            value = str(value or "").strip()
            return value[:limit] or None

        try:
            return PublicLeadCreate(
                **values,
                link=short(meta.get("page_url")),
                pre_page=short(meta.get("referrer")),
                utm_source=short(meta.get("utm_source")),
                utm_medium=short(meta.get("utm_medium")),
                utm_campaign=short(meta.get("utm_campaign")),
                utm_term=short(meta.get("utm_term")),
                ip=short(meta.get("ip"), 45),
                lead_type="form",
                source=short(form.name, 100),
                tag=short(form.tag, 100),
            )
        except ValidationError as exc:
            first = exc.errors()[0]
            raise FormSubmissionError(
                f"{first['loc'][-1]}: {first['msg']}"
            ) from exc
