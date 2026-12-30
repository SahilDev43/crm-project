import { useEffect, useState } from 'react'
import { CalendarClock, Plus, Trash2 } from 'lucide-react'

import ConfirmModal from '../../components/ui/ConfirmModal'
import EmptyState from '../../components/ui/EmptyState'
import StatusPill from '../../components/ui/StatusPill'
import Avatar from '../../components/ui/Avatar'
import { inputClass } from '../../components/ui/FormModal'

import { useAuth } from '../../auth/AuthContext'
import { getAssignableUsers, type DealAssignableUser } from '../../api/deals'
import {
  deleteLeadAssignmentRule,
  getLeadAssignmentRules,
  getLeadAssignmentSettings,
  updateLeadAssignmentRule,
  updateLeadAssignmentSetting,
  type LeadAssignmentRule,
  type LeadAssignmentSetting,
} from '../../api/leadAssignments'

import ShiftForm from './ShiftForm'
import { DAY_NAMES } from './days'

// "09:00:00" -> "9:00 AM"
const formatTime = (value: string) => {
  const [hours, minutes] = value.split(':').map(Number)
  const suffix = hours >= 12 ? 'PM' : 'AM'

  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${suffix}`
}

function LeadAssignments() {
  const { hasPermission } = useAuth()
  const canManage = hasPermission('lead_assignments.manage')

  const [settings, setSettings] = useState<LeadAssignmentSetting[]>([])
  const [rules, setRules] = useState<LeadAssignmentRule[]>([])
  // People who can take each company's deals, for the "nobody on shift" choice.
  const [people, setPeople] = useState<Record<number, DealAssignableUser[]>>({})
  const [companyId, setCompanyId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [ruleToDelete, setRuleToDelete] = useState<LeadAssignmentRule | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        setError('')

        const [settingData, ruleData] = await Promise.all([
          getLeadAssignmentSettings(),
          getLeadAssignmentRules(),
        ])

        setSettings(settingData)
        setRules(ruleData)

        if (canManage) {
          const lists = await Promise.allSettled(
            settingData.map((item) => getAssignableUsers(item.company_id))
          )

          setPeople(Object.fromEntries(
            settingData.map((item, index) => {
              const list = lists[index]
              return [item.company_id, list.status === 'fulfilled' ? list.value : []]
            })
          ))
        }
      } catch (error: any) {
        setError(error.response?.data?.detail || 'Unable to load lead assignment.')
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [reloadKey, canManage])

  const refresh = (text: string) => {
    setMessage(text)
    setReloadKey((key) => key + 1)
  }

  const saveSetting = async (
    setting: LeadAssignmentSetting,
    patch: Partial<Pick<LeadAssignmentSetting, 'auto_create_deals' | 'default_assignee_id'>>
  ) => {
    try {
      setBusyId(`setting-${setting.company_id}`)
      setError('')
      setMessage('')

      const saved = await updateLeadAssignmentSetting(setting.company_id, {
        auto_create_deals: setting.auto_create_deals,
        default_assignee_id: setting.default_assignee_id,
        ...patch,
      })

      setSettings((previous) =>
        previous.map((item) => item.company_id === saved.company_id ? saved : item)
      )
      setMessage(`Saved for ${saved.company_name}.`)
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to save.')
    } finally {
      setBusyId(null)
    }
  }

  const toggleRule = async (rule: LeadAssignmentRule) => {
    try {
      setBusyId(`rule-${rule.id}`)
      setError('')
      setMessage('')

      const saved = await updateLeadAssignmentRule(rule.id, { is_active: !rule.is_active })

      setRules((previous) => previous.map((item) => item.id === saved.id ? saved : item))
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to update the shift.')
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async () => {
    if (!ruleToDelete) return

    try {
      setDeleting(true)
      setError('')

      await deleteLeadAssignmentRule(ruleToDelete.id)

      setRuleToDelete(null)
      refresh('Shift removed.')
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to remove the shift.')
    } finally {
      setDeleting(false)
    }
  }

  const visibleRules = companyId
    ? rules.filter((rule) => rule.company_id === Number(companyId))
    : rules

  return (
    <div className="p-6">

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Lead Assignment</h1>
          <p className="mt-1 text-sm text-slate-500">
            Who gets new website leads, and when. Times are in India time (IST).
          </p>
        </div>

        {canManage && settings.length > 0 && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700"
          >
            <Plus size={17} />
            Add Shift
          </button>
        )}
      </div>

      {error && (
        <div className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
      )}

      {message && !error && (
        <div className="mt-5 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>
      )}

      <h2 className="mt-7 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Companies
      </h2>

      <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading...</div>
        ) : settings.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No companies yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>New website leads</th>
                  <th>When nobody is on shift</th>
                </tr>
              </thead>

              <tbody>
                {settings.map((setting) => {
                  const busy = busyId === `setting-${setting.company_id}`
                  const options = people[setting.company_id] ?? []
                  // Keep the saved person visible even if they dropped off the list.
                  const missing =
                    setting.default_assignee_id !== null &&
                    !options.some((person) => person.id === setting.default_assignee_id)

                  return (
                    <tr key={setting.company_id}>
                      <td className="font-medium text-slate-900">{setting.company_name}</td>

                      <td>
                        <label className={`inline-flex items-center gap-2 text-sm text-slate-700 ${canManage ? 'cursor-pointer' : ''}`}>
                          <input
                            type="checkbox"
                            checked={setting.auto_create_deals}
                            disabled={!canManage || busy}
                            onChange={(event) => saveSetting(setting, { auto_create_deals: event.target.checked })}
                            className="h-4 w-4 rounded border-slate-300 text-red-600"
                          />
                          Become deals automatically
                        </label>
                      </td>

                      <td>
                        {canManage ? (
                          <select
                            value={setting.default_assignee_id ?? ''}
                            disabled={busy || !setting.auto_create_deals}
                            onChange={(event) => saveSetting(setting, {
                              default_assignee_id: event.target.value ? Number(event.target.value) : null,
                            })}
                            className={`${inputClass} max-w-xs py-1.5`}
                          >
                            <option value="">Leave unassigned (queue)</option>
                            {missing && (
                              <option value={setting.default_assignee_id ?? ''}>
                                {setting.default_assignee_name} (no access)
                              </option>
                            )}
                            {options.map((person) => (
                              <option key={person.id} value={person.id}>{person.first_name} {person.last_name}</option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-sm text-slate-700">
                            {setting.default_assignee_name ?? 'Left unassigned (queue)'}
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Shifts</h2>

        {settings.length > 1 && (
          <div className="w-56">
          <select
            value={companyId}
            onChange={(event) => setCompanyId(event.target.value)}
            className={`${inputClass} py-1.5`}
          >
            <option value="">All companies</option>
            {settings.map((setting) => (
              <option key={setting.company_id} value={setting.company_id}>{setting.company_name}</option>
            ))}
          </select>
          </div>
        )}
      </div>

      <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading shifts...</div>
        ) : visibleRules.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No shifts yet"
            hint="Without a shift, new leads go to the company's default person or wait in the queue."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Company</th>
                  <th>Day</th>
                  <th>Time</th>
                  <th>Status</th>
                  {canManage && <th className="text-right">Actions</th>}
                </tr>
              </thead>

              <tbody>
                {visibleRules.map((rule) => {
                  const overnight = rule.end_time < rule.start_time

                  return (
                    <tr key={rule.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={rule.user_name} size="sm" />
                          <span className="whitespace-nowrap font-medium text-slate-900">{rule.user_name}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap">{rule.company_name}</td>
                      <td className="whitespace-nowrap">{DAY_NAMES[rule.day_of_week - 1]}</td>
                      <td className="whitespace-nowrap">
                        {formatTime(rule.start_time)} – {formatTime(rule.end_time)}
                        {overnight && <span className="ml-1.5 text-xs text-slate-400">next day</span>}
                      </td>
                      <td>
                        {!rule.user_eligible ? (
                          <span title="This person is inactive or their role has no access to this company's deals. The shift is skipped.">
                            <StatusPill label="No access" tone="amber" />
                          </span>
                        ) : rule.is_active ? (
                          <StatusPill label="Active" tone="green" />
                        ) : (
                          <StatusPill label="Paused" tone="slate" />
                        )}
                      </td>

                      {canManage && (
                        <td>
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => toggleRule(rule)}
                              disabled={busyId === `rule-${rule.id}`}
                              className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                            >
                              {rule.is_active ? 'Pause' : 'Resume'}
                            </button>

                            <button
                              type="button"
                              onClick={() => setRuleToDelete(rule)}
                              title="Remove"
                              className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && (
        <ShiftForm
          companies={settings}
          initialCompanyId={companyId ? Number(companyId) : undefined}
          onClose={() => setShowForm(false)}
          onSuccess={(text) => {
            setShowForm(false)
            refresh(text)
          }}
        />
      )}

      {ruleToDelete && (
        <ConfirmModal
          title="Remove shift?"
          confirmLabel="Remove Shift"
          busyLabel="Removing..."
          busy={deleting}
          error={error}
          onConfirm={handleDelete}
          onClose={() => { setRuleToDelete(null); setError('') }}
        >
          <strong>{ruleToDelete.user_name}</strong> will no longer get {ruleToDelete.company_name} leads
          on {DAY_NAMES[ruleToDelete.day_of_week - 1]}s.
        </ConfirmModal>
      )}

    </div>
  )
}

export default LeadAssignments
