import { useEffect, useState } from 'react'
import {
  Building2,
  CalendarClock,
  FileText,
  Globe,
  Handshake,
  Layers,
  Mail,
  MessageSquareText,
  Pencil,
  Phone,
  Save,
  Send,
  UserCheck,
  UserPlus,
  UserRound,
  Wallet,
  X,
} from 'lucide-react'

import {
  addDealComment,
  assignDeal,
  getAssignableUsers,
  type DealAssignableUser,
  getDeal,
  getDealFeed,
  getDealPlatforms,
  getDealProjectTypes,
  updateDeal,
  updateDealStatus,
} from '../../api/deals'
import type { Company } from '../../types/company'
import type { Deal, DealFeedEntry, DealMasterData, DealStatus, DealUpdate } from '../../types/deal'
import type { User } from '../../types/user'
import Avatar from '../../components/ui/Avatar'
import {
  DetailChip,
  DetailGrid,
  DetailIcon,
  DetailRows,
  DetailSection,
  DetailText,
  DetailTile,
} from '../../components/ui/DetailModal'
import {
  buttonPrimary,
  Field as FormField,
  FormError,
  FormGrid,
  FormSection,
  inputClass as formInputClass,
} from '../../components/ui/FormModal'
import StatusPill from '../../components/ui/StatusPill'
import { timeAgo } from '../../lib/format'
import { dealStatusTone } from './dealDisplay'
import { useAuth } from '../../auth/AuthContext'

interface DealModalProps {
  dealId: number
  mode: 'view' | 'edit' | 'assign'
  companies: Company[]
  users: User[]
  statuses: DealStatus[]
  onClose: () => void
  onSuccess: (message: string) => void
}

const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-red-500'

function DealModal({ dealId, mode, companies, users, statuses, onClose, onSuccess }: DealModalProps) {
  const { hasPermission } = useAuth()
  const canChangeStatus = hasPermission('deals.change_status')
  // Comments are saved through the deal update permission.
  const canComment = hasPermission('deals.update')
  const [deal, setDeal] = useState<Deal | null>(null)
  const [feed, setFeed] = useState<DealFeedEntry[]>([])
  const [projectTypes, setProjectTypes] = useState<DealMasterData[]>([])
  const [platforms, setPlatforms] = useState<DealMasterData[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [comment, setComment] = useState('')
  const [form, setForm] = useState<DealUpdate>({})
  const [assignedTo, setAssignedTo] = useState('')
  // Only people whose role works on this deal's company can take it.
  const [assignable, setAssignable] = useState<DealAssignableUser[]>([])
  const [statusId, setStatusId] = useState('')

  const load = async () => {
    try {
      setLoading(true)
      setError('')
      const [dealData, feedData, projectTypeData, platformData] = await Promise.all([getDeal(dealId), getDealFeed(dealId), getDealProjectTypes(), getDealPlatforms()])
      setDeal(dealData)
      setFeed(feedData)
      setProjectTypes(projectTypeData)
      setPlatforms(platformData)
      setForm({
        title: dealData.title,
        client_name: dealData.client_name,
        company_id: dealData.company_id,
        project_type_id: dealData.project_type_id,
        platform_id: dealData.platform_id,
        platform_external_id: dealData.platform_external_id,
        job_description: dealData.job_description,
        url: dealData.url,
        client_email: dealData.client_email,
        client_phone: dealData.client_phone,
        contact_email: dealData.contact_email,
        contact_phone: dealData.contact_phone,
        contact_description: dealData.contact_description,
        budget: dealData.budget,
        meeting_time: dealData.meeting_time,
      })
      setAssignedTo(dealData.assigned_to?.toString() ?? '')
      if (mode === 'assign') {
        setAssignable(await getAssignableUsers(dealData.company_id))
      }
      setStatusId(dealData.deal_status_id.toString())
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to load deal details.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [dealId])

  const setText = (field: keyof DealUpdate, value: string) => setForm((current) => ({ ...current, [field]: value || null }))
  const setNumber = (field: keyof DealUpdate, value: string) => setForm((current) => ({ ...current, [field]: value ? Number(value) : null }))

  const submitEdit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    try {
      setSaving(true)
      await updateDeal(dealId, form)
      onSuccess('Deal updated successfully.')
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to update deal.')
    } finally { setSaving(false) }
  }

  const submitAssignment = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!assignedTo) { setError('Select a user to assign this deal.'); return }
    try {
      setSaving(true)
      await assignDeal(dealId, { assigned_to: Number(assignedTo) })
      onSuccess('Deal assigned successfully.')
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to assign deal.')
    } finally { setSaving(false) }
  }

  const submitStatus = async () => {
    if (!deal || Number(statusId) === deal.deal_status_id) return
    try {
      setSaving(true)
      await updateDealStatus(dealId, { deal_status_id: Number(statusId) })
      await load()
      onSuccess('Deal status updated successfully.')
    } catch (error: any) { setError(error.response?.data?.detail || 'Unable to update deal status.') } finally { setSaving(false) }
  }

  const submitComment = async () => {
    if (!comment.trim()) return
    try {
      setSaving(true)
      await addDealComment(dealId, comment)
      setComment('')
      await load()
    } catch (error: any) { setError(error.response?.data?.detail || 'Unable to add comment.') } finally { setSaving(false) }
  }

  const company = deal ? companies.find((item) => item.id === deal.company_id) : undefined
  const companyName = deal ? company?.name ?? 'Unknown company' : ''
  const assignee = users.find((user) => user.id === deal?.assigned_to)
  const assigneeName = assignee ? `${assignee.first_name} ${assignee.last_name}` : 'Unassigned'
  const status = deal ? statuses.find((item) => item.id === deal.deal_status_id) : undefined
  const statusName = deal ? status?.name ?? 'Unknown status' : ''
  const projectTypeName = deal?.project_type_id ? projectTypes.find((item) => item.id === deal.project_type_id)?.name ?? 'Unknown project type' : null
  const platformName = deal?.platform_id ? platforms.find((item) => item.id === deal.platform_id)?.name ?? 'Unknown platform' : null

  const heading = mode === 'edit' ? 'Edit Deal' : mode === 'assign' ? 'Assign Deal' : deal?.title || 'Deal Details'
  const subheading = mode === 'view'
    ? deal ? `${deal.client_name} · ${companyName}` : 'Loading deal...'
    : deal?.title || 'Loading deal...'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">

        <div className="relative border-b border-slate-200 bg-gradient-to-b from-slate-50 to-white px-6 pb-5 pt-6">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
          >
            <X size={18} />
          </button>

          <div className="flex items-start gap-4 pr-10">
            <DetailIcon icon={mode === 'edit' ? Pencil : mode === 'assign' ? UserPlus : Handshake} />

            <div className="min-w-0">
              <h2 className="truncate text-xl font-semibold tracking-tight text-slate-900">{heading}</h2>
              <p className="mt-0.5 truncate text-sm text-slate-500">{subheading}</p>

              {deal && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <StatusPill label={statusName} tone={dealStatusTone(status)} />
                  <DetailChip icon={UserRound}>{assigneeName}</DetailChip>
                  {deal.budget && <DetailChip icon={Wallet}>{deal.budget}</DetailChip>}
                </div>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading deal...</div>
        ) : error && !deal ? (
          <div className="m-6 rounded-lg bg-red-50 p-4 text-sm text-red-600">{error}</div>
        ) : deal && (
          <div className="grid min-h-0 flex-1 lg:grid-cols-[1.2fr_.8fr]">

            <div className={mode === 'view' ? 'overflow-y-auto bg-slate-50/60 p-6' : 'overflow-y-auto p-6'}>
              {error && (mode === 'view'
                ? <div className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</div>
                : <div className="mb-5"><FormError>{error}</FormError></div>
              )}

              {mode === 'edit' ? (
                <form onSubmit={submitEdit} className="space-y-5">
                  <FormSection title="Deal">
                    <FormGrid>
                      <FormField label="Title" required>
                        <input required value={form.title ?? ''} onChange={(event) => setText('title', event.target.value)} className={formInputClass} />
                      </FormField>

                      <FormField label="Client name" required>
                        <input required value={form.client_name ?? ''} onChange={(event) => setText('client_name', event.target.value)} className={formInputClass} />
                      </FormField>

                      <FormField label="Company">
                        <select value={form.company_id ?? ''} onChange={(event) => setNumber('company_id', event.target.value)} className={formInputClass}>
                          {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
                        </select>
                      </FormField>

                      <FormField label="Budget">
                        <input value={form.budget ?? ''} onChange={(event) => setText('budget', event.target.value)} className={formInputClass} />
                      </FormField>

                      <FormField label="Project type">
                        <select value={form.project_type_id ?? ''} onChange={(event) => setNumber('project_type_id', event.target.value)} className={formInputClass}>
                          <option value="">Not specified</option>
                          {projectTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                        </select>
                      </FormField>

                      <FormField label="Platform">
                        <select value={form.platform_id ?? ''} onChange={(event) => setNumber('platform_id', event.target.value)} className={formInputClass}>
                          <option value="">Not specified</option>
                          {platforms.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                        </select>
                      </FormField>
                    </FormGrid>
                  </FormSection>

                  <FormSection title="Contact">
                    <FormGrid>
                      <FormField label="Client email">
                        <input type="email" value={form.client_email ?? ''} onChange={(event) => setText('client_email', event.target.value)} className={formInputClass} />
                      </FormField>

                      <FormField label="Client phone">
                        <input value={form.client_phone ?? ''} onChange={(event) => setText('client_phone', event.target.value)} className={formInputClass} />
                      </FormField>

                      <FormField label="Contact email">
                        <input type="email" value={form.contact_email ?? ''} onChange={(event) => setText('contact_email', event.target.value)} className={formInputClass} />
                      </FormField>

                      <FormField label="Contact phone">
                        <input value={form.contact_phone ?? ''} onChange={(event) => setText('contact_phone', event.target.value)} className={formInputClass} />
                      </FormField>
                    </FormGrid>
                  </FormSection>

                  <FormSection title="More">
                    <FormGrid>
                      <FormField label="Meeting time">
                        <input value={form.meeting_time ?? ''} onChange={(event) => setText('meeting_time', event.target.value)} className={formInputClass} />
                      </FormField>

                      <FormField label="URL">
                        <input value={form.url ?? ''} onChange={(event) => setText('url', event.target.value)} className={formInputClass} />
                      </FormField>
                    </FormGrid>

                    <FormField label="Job description">
                      <textarea rows={4} value={form.job_description ?? ''} onChange={(event) => setText('job_description', event.target.value)} className={formInputClass} />
                    </FormField>
                  </FormSection>

                  {/* ml-auto, not justify-end: global CSS styles ".border-t.justify-end" as a popup footer bar. */}
                  <div className="flex border-t border-slate-200 pt-4">
                    <button disabled={saving} className={`${buttonPrimary} ml-auto`}>
                      <Save size={16} />
                      {saving ? 'Saving...' : 'Save Deal'}
                    </button>
                  </div>
                </form>
              ) : mode === 'assign' ? (
                <form onSubmit={submitAssignment} className="max-w-md space-y-5">
                  <FormField label="Assign to" required>
                    <select required value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)} className={formInputClass}>
                      <option value="">Select user</option>
                      {assignable.map((user) => <option key={user.id} value={user.id}>{user.first_name} {user.last_name}</option>)}
                    </select>
                  </FormField>

                  <button disabled={saving} className={buttonPrimary}>
                    <UserPlus size={16} />
                    {saving ? 'Assigning...' : 'Assign Deal'}
                  </button>
                </form>
              ) : (
                <div className="space-y-6">
                  {deal.job_description && (
                    <DetailSection title="Job description">
                      <DetailText icon={FileText}>{deal.job_description}</DetailText>
                    </DetailSection>
                  )}

                  <DetailSection title="Deal">
                    <DetailGrid>
                      <DetailTile icon={UserRound} label="Client" value={deal.client_name} />
                      <DetailTile icon={Building2} label="Company" value={companyName} />
                      <DetailTile icon={UserCheck} label="Assigned to" value={assigneeName} />
                      <DetailTile icon={Wallet} label="Budget" value={deal.budget} />
                      <DetailTile icon={Layers} label="Project type" value={projectTypeName} />
                      <DetailTile icon={Globe} label="Platform" value={platformName} />
                      <DetailTile icon={CalendarClock} label="Meeting time" value={deal.meeting_time} />
                    </DetailGrid>
                  </DetailSection>

                  {(deal.client_email || deal.client_phone || deal.contact_email || deal.contact_phone) && (
                    <DetailSection title="Contact">
                      <DetailGrid>
                        <DetailTile icon={Mail} label="Client email" value={deal.client_email} href={deal.client_email ? `mailto:${deal.client_email}` : undefined} />
                        <DetailTile icon={Phone} label="Client phone" value={deal.client_phone} />
                        <DetailTile icon={Mail} label="Contact email" value={deal.contact_email} href={deal.contact_email ? `mailto:${deal.contact_email}` : undefined} />
                        <DetailTile icon={Phone} label="Contact phone" value={deal.contact_phone} />
                      </DetailGrid>
                    </DetailSection>
                  )}

                  <DetailSection title="More">
                    <DetailRows
                      rows={[
                        ['URL', deal.url ? <span title={deal.url}>{deal.url}</span> : null],
                        ['Lead', deal.lead_id ? `Lead #${deal.lead_id}` : null],
                        ['Updated', new Date(deal.updated_at).toLocaleString()],
                      ]}
                    />
                  </DetailSection>

                  {canChangeStatus && (
                    <DetailSection title="Change status">
                      <div className="flex items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
                        <div className="min-w-0 flex-1">
                          <Field label="Status">
                            <select value={statusId} onChange={(event) => setStatusId(event.target.value)} className={inputClass}>
                              {statuses.map((status) => <option key={status.id} value={status.id}>{status.name}</option>)}
                            </select>
                          </Field>
                        </div>
  
                        <button
                          type="button"
                          onClick={submitStatus}
                          disabled={saving || statusId === deal.deal_status_id.toString()}
                          className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          Update Status
                        </button>
                      </div>
                    </DetailSection>
                  )}
                </div>
              )}
            </div>

            <div className="flex min-h-0 flex-col border-l border-slate-200 bg-white">
              <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5">
                <MessageSquareText size={15} className="text-slate-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Activity</h3>
              </div>

              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
                {feed.length === 0 ? (
                  <p className="text-sm text-slate-500">No activity yet.</p>
                ) : feed.map((entry) => (
                  <div key={entry.id} className="flex gap-3">
                    <Avatar name={entry.actor_name || 'System'} size="sm" />

                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-slate-700">
                        <span className="font-semibold text-slate-900">{entry.actor_name || 'System'}</span>{' '}
                        {entry.event_type === 'comment' ? 'commented:' : entry.content}
                      </p>

                      {entry.event_type === 'comment' && (
                        <p className="mt-1.5 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                          {entry.content}
                        </p>
                      )}

                      <p className="mt-1 text-xs text-slate-400" title={new Date(entry.created_at).toLocaleString()}>
                        {timeAgo(entry.created_at)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {canComment && (
                <div className="border-t border-slate-200 bg-slate-50/60 p-4">
                  <textarea value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Write a comment..." rows={2} className={inputClass} />
  
                  <button
                    type="button"
                    onClick={submitComment}
                    disabled={saving || !comment.trim()}
                    className="mt-2 ml-auto flex items-center gap-2 rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                  >
                    <Send size={15} />
                    Comment
                  </button>
                </div>
              )}
            </div>

          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-6 py-3.5">
          <p className="text-xs text-slate-400">Deal #{dealId}</p>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string, children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <span className="mt-1.5 block">{children}</span>
    </label>
  )
}

export default DealModal
