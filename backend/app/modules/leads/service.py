from app.common.scope import DataScope
from sqlalchemy.exc import IntegrityError

from app.db.unit_of_work import UnitOfWork
from app.modules.companies.repository import CompanyRepository
from app.modules.leads.model import Lead
from app.modules.leads.repository import LeadRepository
from app.modules.leads.public_schema import PublicLeadCreate
from app.common.exceptions import (
    ApiKeyCompanyMismatchError,
    CompanyNotFoundError,
    CompanyInactiveError,
    LeadNotFoundError,
    LeadAlreadyExistsError,
    DefaultLeadStatusNotFoundError,
)
import math

class LeadService:

    def __init__(
        self,
        repo: LeadRepository,
        company_repo: CompanyRepository,
        uow: UnitOfWork,
        auto_deal=None,
    ):
        self.repo = repo
        self.company_repo = company_repo
        self.uow = uow
        # Turns a new website lead into a deal (LeadAutoDeal).
        self.auto_deal = auto_deal

    async def get_leads(
        self,
        company_id: int | None = None,
        status_id: int | None = None,
        lead_type: str | None = None,
        search: str | None = None,
        page: int = 1,
        page_size: int = 10,
        scope: DataScope | None = None,
    ) -> dict:
        leads, total = await self.repo.get_all(
            company_ids=scope.lead_company_ids() if scope else None,
            company_id=company_id,
            status_id=status_id,
            lead_type=lead_type,
            search=search,
            page=page,
            page_size=page_size,
        )

        return {
            "items": leads,
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": math.ceil(total / page_size) if total else 0,
        }


    async def get_lead(
        self,
        lead_id: int,
        scope: DataScope | None = None,
    ) -> Lead:

        lead = await self.repo.get_by_id(lead_id)

        # A lead of another company is reported as missing, not forbidden,
        # so its existence is not revealed.
        if not lead or (scope and not scope.allows_lead(lead)):
            raise LeadNotFoundError()

        return lead

    async def delete_lead(
        self,
        lead_id: int,
        scope: DataScope | None = None,
    ) -> None:

        lead = await self.repo.get_by_id(lead_id)

        if not lead or (scope and not scope.allows_lead(lead)):
            raise LeadNotFoundError()

        async with self.uow:
            await self.repo.delete(lead)
            await self.repo.flush()

    async def get_statuses(self):
        return await self.repo.get_all_statuses()

    async def create_public_lead(
        self,
        company_id: int,
        data: PublicLeadCreate,
        form_id: int | None = None,
    ) -> Lead:

        if data.company_id is not None and data.company_id != company_id:
            raise ApiKeyCompanyMismatchError()

        company = await self.company_repo.get_by_id(company_id)

        if not company:
            raise CompanyNotFoundError()

        if not company.is_active:
            raise CompanyInactiveError()

        if data.external_lead_id:
            existing = await self.repo.get_by_external_id(
                company_id=company_id,
                external_lead_id=data.external_lead_id,
                # Deleted leads keep their row, and the unique constraint
                # on (company_id, external_lead_id) still applies to them.
                include_deleted=True,
            )

            if existing:
                raise LeadAlreadyExistsError()

        status = await self.repo.get_status_by_code("new")

        if not status:
            raise DefaultLeadStatusNotFoundError()

        lead = Lead(
            **data.model_dump(exclude={"company_id"}),
            company_id=company_id,
            status_id=status.id,
            form_id=form_id,
        )

        try:
            async with self.uow:
                await self.repo.create(lead)
                await self.repo.flush()

                # The deal is made in the same transaction, so a lead is
                # never left half converted.
                if self.auto_deal is not None:
                    await self.auto_deal.run(lead)
        except IntegrityError as exc:
            # Two requests with the same external_lead_id can both pass the
            # check above; the unique constraint catches the second one.
            if "uq_leads_company_external_lead_id" in str(exc.orig):
                raise LeadAlreadyExistsError() from exc
            raise

        lead = await self.repo.get_by_id(lead.id)

        return lead
