import { useEffect, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Handshake,
  Loader2,
  Search,
  Eye,
  Pencil,
  UserPlus,
  CheckCircle,
  Trash2,
} from 'lucide-react'

import { getCompanies } from '../../api/companies'
import { acceptDeal as acceptDealRequest, deleteDeal, getDeals, getDealStatuses } from '../../api/deals'
import { getUser, getUsers } from '../../api/users'
import { useAuth } from '../../auth/AuthContext'
import type { Company } from '../../types/company'
import type { Deal, DealStatus } from '../../types/deal'
import type { User } from '../../types/user'
import Avatar from '../../components/ui/Avatar'
import ConfirmModal from '../../components/ui/ConfirmModal'
import EmptyState from '../../components/ui/EmptyState'
import StatusPill from '../../components/ui/StatusPill'
import DealModal from './DealModal'
import { dealStatusTone } from './dealDisplay'

const PAGE_SIZE = 10

function Deals() {
  const { user: currentUser, hasPermission } = useAuth()
  const canUpdate = hasPermission('deals.update')
  const canAssign = hasPermission('deals.assign')
  const canDelete = hasPermission('deals.delete')
  const canViewCompanies = hasPermission('companies.view')
  const canViewUsers = hasPermission('users.view')
  const [deals, setDeals] = useState<Deal[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [statuses, setStatuses] = useState<DealStatus[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [companyId, setCompanyId] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [reloadKey, setReloadKey] = useState(0)
  const [message, setMessage] = useState('')
  const [modal, setModal] = useState<{ id: number, mode: 'view' | 'edit' | 'assign' } | null>(null)
  const [dealToDelete, setDealToDelete] = useState<Deal | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [acceptingId, setAcceptingId] = useState<number | null>(null)

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearch(search.trim())
      setPage(1)
    }, 400)

    return () => clearTimeout(timeout)
  }, [search])

  useEffect(() => {
    // Each lookup needs its own permission, so one that fails must not
    // take the other two down with it; rows fall back to ids.
    const loadLookups = async () => {
      const [companyData, userData, statusData] = await Promise.allSettled([
        // Only asked for when the role may read them.
        canViewCompanies
          ? getCompanies({ page_size: 100 })
          : Promise.reject(new Error('not permitted')),
        canViewUsers
          ? getUsers({ page_size: 100 })
          : Promise.reject(new Error('not permitted')),
        getDealStatuses(),
      ])

      if (companyData.status === 'fulfilled') setCompanies(companyData.value.items)
      if (userData.status === 'fulfilled') setUsers(userData.value.items)
      if (statusData.status === 'fulfilled') setStatuses(statusData.value)
    }

    loadLookups()
  }, [canViewCompanies, canViewUsers])

  useEffect(() => {
    const loadDeals = async () => {
      try {
        setLoading(true)
        setError('')

        const data = await getDeals({
          company_id: companyId ? Number(companyId) : undefined,
          search: debouncedSearch || undefined,
          page,
          page_size: PAGE_SIZE,
        })

        if (data.items.length === 0 && page > 1 && data.total_pages > 0) {
          setPage(data.total_pages)
          return
        }

        setDeals(data.items)
        setTotal(data.total)
        setTotalPages(data.total_pages)
      } catch (error: any) {
        setError(error.response?.data?.detail || 'Unable to load deals.')
      } finally {
        setLoading(false)
      }
    }

    loadDeals()
  }, [companyId, debouncedSearch, page, reloadKey])

  // Assignee names normally come from the 100-row user lookup loaded above.
  // Fetch only the ids that aren't there yet, off the critical path, so the
  // table renders immediately instead of waiting on a fan-out of requests.
  useEffect(() => {
    const missing = [...new Set(
      deals
        .map((deal) => deal.assigned_to)
        .filter((id): id is number => id !== null && id !== undefined)
    )].filter((id) => !users.some((user) => user.id === id))

    if (missing.length === 0 || !canViewUsers) {
      return
    }

    let cancelled = false

    Promise.allSettled(missing.map((id) => getUser(id))).then((results) => {
      if (cancelled) {
        return
      }

      const fetched = results
        .filter(
          (result): result is PromiseFulfilledResult<User> =>
            result.status === 'fulfilled'
        )
        .map((result) => result.value)

      if (fetched.length > 0) {
        setUsers((current) => [
          ...current,
          ...fetched.filter(
            (user) => !current.some((existing) => existing.id === user.id)
          ),
        ])
      }
    })

    return () => {
      cancelled = true
    }
  }, [deals, users, canViewUsers])

  const companyName = (id: number) =>
    companies.find((company) => company.id === id)?.name ??
    // Without access to the company list there is no name to show.
    (canViewCompanies ? `Company #${id}` : '—')

  const assigneeName = (id: number | null | undefined) => {
    if (!id) {
      return 'Unassigned'
    }

    const user = users.find((item) => item.id === id)

    if (user) {
      return `${user.first_name} ${user.last_name}`
    }

    // A role without access to the user list still knows its own name.
    if (currentUser && currentUser.id === id) {
      return `${currentUser.first_name} ${currentUser.last_name}`
    }

    return canViewUsers ? 'Unknown user' : 'Another user'
  }

  const statusName = (id: number) =>
    statuses.find((status) => status.id === id)?.name ?? 'Unknown status'

  const refresh = (successMessage?: string) => {
    if (successMessage) setMessage(successMessage)
    setModal(null)
    setReloadKey((value) => value + 1)
  }

  const acceptDeal = async (deal: Deal) => {
    if (!currentUser || deal.assigned_to || acceptingId !== null) return
    try {
      setAcceptingId(deal.id)
      setError('')
      await acceptDealRequest(deal.id)
      refresh('Deal accepted successfully.')
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to accept deal.')
    } finally {
      setAcceptingId(null)
    }
  }

  const confirmDelete = async () => {
    if (!dealToDelete) return
    try {
      setDeleting(true)
      await deleteDeal(dealToDelete.id)
      setDealToDelete(null)
      refresh('Deal deleted successfully.')
    } catch (error: any) { setError(error.response?.data?.detail || 'Unable to delete deal.') } finally { setDeleting(false) }
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Deals</h1>
        <p className="mt-1 text-sm text-slate-500">View and manage your sales pipeline.</p>
      </div>

      {error && <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>}
      {message && <div className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>}

      <div className="mb-4 grid gap-3 md:grid-cols-2">
        <label className="relative block">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search deals..." className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-red-500" />
        </label>
        {companies.length > 1 && (
          <select value={companyId} onChange={(event) => { setCompanyId(event.target.value); setPage(1) }} className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-red-500">
            <option value="">All companies</option>
            {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
          </select>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="flex flex-col items-center gap-3 p-12 text-center text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-red-600" />
            Loading deals...
          </div>
        ) : deals.length === 0 ? (
          <EmptyState
            icon={Handshake}
            title={debouncedSearch ? `No deals match "${debouncedSearch}"` : 'No deals found'}
            hint={
              debouncedSearch
                ? 'Try a different search or clear the company filter.'
                : 'Deals appear here when a lead is added to a deal.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th>Deal</th>
                  <th>Client</th>
                  <th>Company</th>
                  <th>Status</th>
                  <th>Assigned To</th>
                  <th className="text-right">Budget</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {deals.map((deal) => (
                  <tr key={deal.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <Avatar name={deal.title} />

                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">{deal.title}</p>
                          <p className="truncate text-xs text-slate-500">Deal #{deal.id}</p>
                        </div>
                      </div>
                    </td>

                    <td>
                      <p className="text-slate-700">{deal.client_name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{deal.client_email || '—'}</p>
                    </td>

                    <td>{companyName(deal.company_id)}</td>

                    <td>
                      <StatusPill
                        label={statusName(deal.deal_status_id)}
                        tone={dealStatusTone(statuses.find((status) => status.id === deal.deal_status_id))}
                      />
                    </td>

                    <td>
                      {deal.assigned_to ? (
                        <div className="flex items-center gap-2">
                          <Avatar name={assigneeName(deal.assigned_to)} size="sm" />
                          <span className="whitespace-nowrap">{assigneeName(deal.assigned_to)}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400">{assigneeName(deal.assigned_to)}</span>
                      )}
                    </td>

                    <td className="whitespace-nowrap text-right font-medium tabular-nums text-slate-900">
                      {deal.budget || <span className="font-normal text-slate-400">—</span>}
                    </td>

                    <td>
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setModal({ id: deal.id, mode: 'view' })}
                          title="View"
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                        >
                          <Eye size={16} />
                        </button>

                        {canUpdate && (
                          <button
                            type="button"
                            onClick={() => setModal({ id: deal.id, mode: 'edit' })}
                            title="Edit"
                            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                          >
                            <Pencil size={16} />
                          </button>
                        )}

                        {canAssign && (
                          <button
                            type="button"
                            onClick={() => setModal({ id: deal.id, mode: 'assign' })}
                            title="Assign"
                            className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                          >
                            <UserPlus size={16} />
                          </button>
                        )}

                        {!deal.assigned_to && (
                          <button
                            type="button"
                            onClick={() => acceptDeal(deal)}
                            disabled={!currentUser || acceptingId !== null}
                            title="Accept Deal"
                            className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <CheckCircle size={16} />
                          </button>
                        )}

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDealToDelete(deal)}
                            title="Delete"
                            className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {!loading && total > 0 && (
        <div className="mt-4 flex items-center justify-between gap-4 text-sm text-slate-600">
          <span>{total} deal{total === 1 ? '' : 's'} found</span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setPage((currentPage) => currentPage - 1)} disabled={page === 1} className="rounded-lg border border-slate-300 p-2 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"><ChevronLeft size={16} /></button>
            <span>Page {page} of {totalPages}</span>
            <button type="button" onClick={() => setPage((currentPage) => currentPage + 1)} disabled={page >= totalPages} className="rounded-lg border border-slate-300 p-2 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"><ChevronRight size={16} /></button>
          </div>
        </div>
      )}

      {modal && (
        <DealModal
          dealId={modal.id}
          mode={modal.mode}
          companies={companies}
          users={users}
          statuses={statuses}
          onClose={() => setModal(null)}
          onSuccess={refresh}
        />
      )}

      {dealToDelete && (
        <ConfirmModal
          title="Delete deal?"
          confirmLabel="Delete Deal"
          busyLabel="Deleting..."
          busy={deleting}
          onConfirm={confirmDelete}
          onClose={() => setDealToDelete(null)}
        >
          <strong>{dealToDelete.title}</strong> will be deleted. This action cannot be undone.
        </ConfirmModal>
      )}
    </div>
  )
}

export default Deals
