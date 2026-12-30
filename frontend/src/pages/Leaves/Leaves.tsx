import { useEffect, useState } from 'react'
import { CalendarOff, Check, Plus, X } from 'lucide-react'

import Avatar from '../../components/ui/Avatar'
import ConfirmModal from '../../components/ui/ConfirmModal'
import EmptyState from '../../components/ui/EmptyState'
import StatusPill from '../../components/ui/StatusPill'
import { inputClass } from '../../components/ui/FormModal'

import { useAuth } from '../../auth/AuthContext'
import {
  cancelLeave,
  getAllLeaves,
  getMyLeaves,
  reviewLeave,
  type LeaveRequest,
  type LeaveStatus,
} from '../../api/leaves'

import LeaveForm from './LeaveForm'
import { STATUS_TONES, leaveDates, leaveLength, leaveTypeLabel, statusLabel } from './leaveDisplay'

type Tab = 'mine' | 'team'

function Leaves() {
  const { user: currentUser, hasPermission } = useAuth()
  const canViewAll = hasPermission('leaves.view')
  const canApprove = canViewAll && hasPermission('leaves.approve')

  const [tab, setTab] = useState<Tab>('mine')
  const [mine, setMine] = useState<LeaveRequest[]>([])
  const [team, setTeam] = useState<LeaveRequest[]>([])
  const [statusFilter, setStatusFilter] = useState<LeaveStatus | ''>('pending')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [reviewing, setReviewing] = useState<{ leave: LeaveRequest, status: 'approved' | 'rejected' } | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        setError('')

        const [mineData, teamData] = await Promise.all([
          getMyLeaves(),
          canViewAll ? getAllLeaves(statusFilter || undefined) : Promise.resolve([]),
        ])

        setMine(mineData)
        setTeam(teamData)
      } catch (error: any) {
        setError(error.response?.data?.detail || 'Unable to load leave requests.')
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [reloadKey, canViewAll, statusFilter])

  const refresh = (text: string) => {
    setMessage(text)
    setReloadKey((key) => key + 1)
  }

  const handleCancel = async (leave: LeaveRequest) => {
    try {
      setBusy(true)
      setError('')
      await cancelLeave(leave.id)
      refresh('Request cancelled.')
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to cancel the request.')
    } finally {
      setBusy(false)
    }
  }

  const handleReview = async () => {
    if (!reviewing) return

    try {
      setBusy(true)
      setError('')
      await reviewLeave(reviewing.leave.id, reviewing.status, note.trim() || null)
      setReviewing(null)
      setNote('')
      refresh(reviewing.status === 'approved' ? 'Leave approved.' : 'Leave rejected.')
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to save the decision.')
    } finally {
      setBusy(false)
    }
  }

  const year = new Date().getFullYear()
  const thisYear = mine.filter((leave) => leave.start_date.startsWith(String(year)))
  const daysTaken = thisYear.filter((leave) => leave.status === 'approved').reduce((sum, leave) => sum + Number(leave.days), 0)
  const daysPending = thisYear.filter((leave) => leave.status === 'pending').reduce((sum, leave) => sum + Number(leave.days), 0)

  const rows = tab === 'mine' ? mine : team
  const today = new Date().toISOString().slice(0, 10)

  return (
    <div className="p-6">

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Leaves</h1>
          <p className="mt-1 text-sm text-slate-500">Ask for time off and follow your requests.</p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700"
        >
          <Plus size={17} />
          Apply for Leave
        </button>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[
          { label: `Days taken in ${year}`, value: daysTaken },
          { label: 'Days waiting for approval', value: daysPending },
          { label: `Requests in ${year}`, value: thisYear.length },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white px-5 py-4">
            <p className="text-2xl font-semibold tracking-tight text-slate-900">{loading ? '…' : value}</p>
            <p className="mt-0.5 text-xs text-slate-500">{label}</p>
          </div>
        ))}
      </div>

      {error && !reviewing && (
        <div className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
      )}

      {message && !error && (
        <div className="mt-5 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>
      )}

      {canViewAll && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex gap-1 rounded-xl bg-slate-200/60 p-1">
            {([['mine', 'My leaves'], ['team', 'Everyone']] as [Tab, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                aria-pressed={tab === key}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'team' && (
            <div className="w-48">
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as LeaveStatus | '')} className={`${inputClass} py-1.5`}>
                <option value="pending">Waiting for approval</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="cancelled">Cancelled</option>
                <option value="">All requests</option>
              </select>
            </div>
          )}
        </div>
      )}

      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading leave requests...</div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={CalendarOff}
            title={tab === 'mine' ? 'No leave requests yet' : 'Nothing here'}
            hint={tab === 'mine' ? 'Use "Apply for Leave" to ask for time off.' : 'No requests match this filter.'}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  {tab === 'team' && <th>Person</th>}
                  <th>Type</th>
                  <th>Dates</th>
                  <th>Length</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {rows.map((leave) => {
                  const canCancel = tab === 'mine' && (leave.status === 'pending' || (leave.status === 'approved' && leave.start_date > today))
                  const canDecide = tab === 'team' && canApprove && leave.status === 'pending' && leave.user_id !== currentUser?.id

                  return (
                    <tr key={leave.id}>
                      {tab === 'team' && (
                        <td>
                          <div className="flex items-center gap-2.5">
                            <Avatar name={leave.user_name} size="sm" />
                            <span className="whitespace-nowrap font-medium text-slate-900">{leave.user_name}</span>
                          </div>
                        </td>
                      )}
                      <td className="whitespace-nowrap">{leaveTypeLabel(leave.leave_type)}</td>
                      <td className="whitespace-nowrap">{leaveDates(leave)}</td>
                      <td className="whitespace-nowrap">{leaveLength(leave)}</td>
                      <td className="max-w-xs">
                        <p className="truncate" title={leave.reason ?? ''}>{leave.reason || '—'}</p>
                        {leave.review_note && (
                          <p className="truncate text-xs text-slate-500" title={leave.review_note}>
                            {leave.reviewer_name ?? 'Approver'}: {leave.review_note}
                          </p>
                        )}
                      </td>
                      <td><StatusPill label={statusLabel(leave.status)} tone={STATUS_TONES[leave.status]} /></td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          {canDecide && (
                            <>
                              <button type="button" onClick={() => setReviewing({ leave, status: 'approved' })} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50">
                                <Check size={15} /> Approve
                              </button>
                              <button type="button" onClick={() => setReviewing({ leave, status: 'rejected' })} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-medium text-rose-600 hover:bg-rose-50">
                                <X size={15} /> Reject
                              </button>
                            </>
                          )}

                          {canCancel && (
                            <button type="button" onClick={() => handleCancel(leave)} disabled={busy} className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50">
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && (
        <LeaveForm
          onClose={() => setShowForm(false)}
          onSuccess={() => {
            setShowForm(false)
            setTab('mine')
            refresh('Request sent.')
          }}
        />
      )}

      {reviewing && (
        <ConfirmModal
          title={reviewing.status === 'approved' ? 'Approve leave?' : 'Reject leave?'}
          confirmLabel={reviewing.status === 'approved' ? 'Approve' : 'Reject'}
          busyLabel="Saving..."
          busy={busy}
          error={error}
          onConfirm={handleReview}
          onClose={() => { setReviewing(null); setNote(''); setError('') }}
        >
          <strong>{reviewing.leave.user_name}</strong> · {leaveTypeLabel(reviewing.leave.leave_type)} · {leaveDates(reviewing.leave)} ({leaveLength(reviewing.leave)})
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Note for the person (optional)"
            className={`${inputClass} mt-3 resize-none`}
          />
        </ConfirmModal>
      )}

    </div>
  )
}

export default Leaves
