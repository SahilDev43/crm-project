from sqlalchemy import and_, false, select, func, or_, update

from app.common.scope import DataScope
from app.modules.roles.company_access_model import DealAccess
from app.db.base_repository import BaseRepository
from app.modules.deals.model import Deal
from app.modules.invoices.model import Invoice

def scope_filter(scope: DataScope | None):
    """SQL condition for the deals a user may see (``None`` = no limit)."""
    if scope is None or scope.all_companies:
        return None

    conditions = []

    everything = scope.deal_company_ids(DealAccess.ALL)
    assigned_only = scope.deal_company_ids(DealAccess.ASSIGNED)
    queue = scope.queue_company_ids()

    if everything:
        conditions.append(Deal.company_id.in_(everything))

    if assigned_only:
        conditions.append(
            and_(
                Deal.company_id.in_(assigned_only),
                Deal.assigned_to == scope.user_id,
            )
        )

    if queue:
        conditions.append(
            and_(
                Deal.company_id.in_(queue),
                Deal.assigned_to.is_(None),
            )
        )

    return or_(*conditions) if conditions else false()


class DealRepository(BaseRepository):

    async def get_by_id(self, deal_id: int) -> Deal | None:
        result = await self.db.execute(
            select(Deal).where(Deal.id == deal_id)
        )

        return result.scalar_one_or_none()

    async def get_all(
        self,
        company_id: int | None = None,
        deal_status_id: int | None = None,
        platform_id: int | None = None,
        project_type_id: int | None = None,
        assigned_to: int | None = None,
        search: str | None = None,
        page: int = 1,
        page_size: int = 10,
        scope: DataScope | None = None,
        unassigned: bool = False,
    ) -> tuple[list[Deal], int]:

        query = select(Deal)

        count_query = select(func.count()).select_from(Deal)

        visible = scope_filter(scope)

        if visible is not None:
            query = query.where(visible)
            count_query = count_query.where(visible)

        if unassigned:
            query = query.where(Deal.assigned_to.is_(None))
            count_query = count_query.where(Deal.assigned_to.is_(None))

        # Filters

        if company_id is not None:
            query = query.where(Deal.company_id == company_id)
            count_query = count_query.where(Deal.company_id == company_id)

        if deal_status_id is not None:
            query = query.where(
                Deal.deal_status_id == deal_status_id
            )
            count_query = count_query.where(
                Deal.deal_status_id == deal_status_id
            )

        if platform_id is not None:
            query = query.where(
                Deal.platform_id == platform_id
            )
            count_query = count_query.where(
                Deal.platform_id == platform_id
            )

        if project_type_id is not None:
            query = query.where(
                Deal.project_type_id == project_type_id
            )
            count_query = count_query.where(
                Deal.project_type_id == project_type_id
            )

        if assigned_to is not None:
            query = query.where(
                Deal.assigned_to == assigned_to
            )
            count_query = count_query.where(
                Deal.assigned_to == assigned_to
            )

        if search:
            search_term = f"%{search.strip()}%"

            search_filter = or_(
                Deal.title.ilike(search_term),
                Deal.client_name.ilike(search_term),
                Deal.client_email.ilike(search_term),
                Deal.client_phone.ilike(search_term),
                Deal.external_lead_id.ilike(search_term)
            )

            query = query.where(search_filter)
            count_query = count_query.where(search_filter)

        # Total records
        total_results = await self.db.execute(count_query)
        total = total_results.scalar_one()

        # Pagination
        offset = (page - 1) * page_size

        query = query.order_by(Deal.id.desc()).offset(offset).limit(page_size)

        result = await self.db.execute(query)

        deals = list(result.scalars().all())

        return deals, total

    async def claim(self, deal_id: int, user_id: int) -> bool:
        """Assign an unassigned deal to ``user_id``.

        Done as one conditional UPDATE so that when two people accept the
        same deal at the same moment only one of them gets it.
        """
        result = await self.db.execute(
            update(Deal)
            .where(Deal.id == deal_id, Deal.assigned_to.is_(None))
            .values(
                assigned_to=user_id,
                accepted_by=user_id,
                updated_by=user_id,
            )
        )

        return result.rowcount == 1

    async def create(self, deal: Deal) -> Deal:
        self.db.add(deal)
        return deal

    async def update(self, deal: Deal) -> Deal:
        return deal

    async def has_invoices(self, deal_id: int) -> bool:
        # Soft-deleted invoices count too: their rows still reference the
        # deal, so the foreign key blocks the delete either way.
        result = await self.db.execute(
            select(Invoice.id).where(Invoice.deal_id == deal_id).limit(1)
        )

        return result.scalar_one_or_none() is not None

    async def has_other_deals_for_lead(
        self,
        lead_id: int,
        exclude_deal_id: int,
    ) -> bool:
        result = await self.db.execute(
            select(Deal.id).where(
                Deal.lead_id == lead_id,
                Deal.id != exclude_deal_id,
            ).limit(1)
        )

        return result.scalar_one_or_none() is not None

    async def delete(self, deal: Deal) -> None:
        await self.db.delete(deal)