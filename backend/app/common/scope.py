"""Who may see which records.

Leads and deals belong to a company.  Which companies a user works on is
decided by their role, in the role's "company access" grid - one line per
company saying:

* leads  - may the role see that company's leads;
* deals  - none / only the deals assigned to the user / every deal;
* queue  - may the role also see that company's unassigned deals, so a
           user can pick them up.

A role holding the ``companies.view_all`` permission skips the grid and
sees every company (head office / admin).

Users, companies and the HR / finance modules are tied to the user's own
("home") company instead.

Routes turn the current user into a ``DataScope`` and pass it down, so
every query and lookup is narrowed the same way.
"""

from dataclasses import dataclass, field

from app.modules.roles.company_access_model import DealAccess

ALL_COMPANIES = "companies.view_all"


def user_permissions(user) -> set[str]:
    """What a user may do in the end: their role's permissions, plus the
    ones given to them personally, minus the ones taken from them."""

    names: set[str] = set()

    if user.role:
        names = {
            role_permission.permission.name
            for role_permission in user.role.role_permissions
        }

    for override in user.permission_overrides:
        if override.granted:
            names.add(override.permission.name)
        else:
            names.discard(override.permission.name)

    return names


@dataclass(frozen=True)
class CompanyAccess:
    leads: bool = False
    deals: int = DealAccess.NONE
    queue: bool = False


@dataclass(frozen=True)
class DataScope:
    user_id: int

    # The company the user belongs to (users, HR, invoices).
    home_company_id: int | None

    # Sees every company; ``access`` is ignored.
    all_companies: bool

    # company id -> what the role may see of it.
    access: dict[int, CompanyAccess] = field(default_factory=dict)

    # ---- companies and users -------------------------------------------

    @property
    def company_id(self) -> int | None:
        """Home company filter for users; ``None`` means every company."""
        return None if self.all_companies else self.home_company_id

    def allows_company(self, company_id: int | None) -> bool:
        """May the user manage this company's users / settings."""
        return self.all_companies or self.home_company_id == company_id

    def visible_company_ids(self) -> set[int] | None:
        """Companies the user may see by name; ``None`` means all."""
        if self.all_companies:
            return None

        ids = set(self.access)

        if self.home_company_id is not None:
            ids.add(self.home_company_id)

        return ids

    # ---- leads ----------------------------------------------------------

    def lead_company_ids(self) -> set[int] | None:
        if self.all_companies:
            return None

        return {cid for cid, item in self.access.items() if item.leads}

    def allows_lead(self, lead) -> bool:
        ids = self.lead_company_ids()

        return ids is None or lead.company_id in ids

    # ---- deals ----------------------------------------------------------

    def deal_company_ids(self, level: int) -> set[int]:
        return {
            cid for cid, item in self.access.items() if item.deals == level
        }

    def queue_company_ids(self) -> set[int]:
        return {cid for cid, item in self.access.items() if item.queue}

    def deal_access(self, company_id: int | None) -> int:
        if self.all_companies:
            return DealAccess.ALL

        item = self.access.get(company_id)

        return item.deals if item else DealAccess.NONE

    def allows_deal(self, deal) -> bool:
        if self.all_companies:
            return True

        item = self.access.get(deal.company_id)

        if not item:
            return False

        if item.deals == DealAccess.ALL:
            return True

        if item.deals == DealAccess.ASSIGNED and deal.assigned_to == self.user_id:
            return True

        # Unassigned deals waiting to be picked up.
        return item.queue and deal.assigned_to is None

    def allows_new_deal(self, company_id: int) -> bool:
        return self.deal_access(company_id) != DealAccess.NONE

    def can_take_deals_of(self, company_id: int) -> bool:
        """Would a deal of this company be visible to the user once it is
        assigned to them."""
        return self.deal_access(company_id) != DealAccess.NONE


def build_scope(user) -> DataScope:
    all_companies = ALL_COMPANIES in user_permissions(user)

    access: dict[int, CompanyAccess] = {}

    if user.role and not all_companies:
        for row in user.role.company_access:
            access[row.company_id] = CompanyAccess(
                leads=row.can_view_leads,
                deals=row.deals_access,
                queue=row.can_view_queue,
            )

    return DataScope(
        user_id=user.id,
        home_company_id=user.company_id,
        all_companies=all_companies,
        access=access,
    )


def can_be_assigned_deals(user, company_id: int) -> bool:
    """Can this user open a deal of the company once it is assigned to
    them: their role must open the Deals area and work on the company."""
    return (
        "deals.view" in user_permissions(user)
        and build_scope(user).can_take_deals_of(company_id)
    )
