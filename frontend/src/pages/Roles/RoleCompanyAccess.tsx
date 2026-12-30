import { useEffect, useState } from 'react'
import { Building2, X } from 'lucide-react'

import { FormError, buttonPrimary, buttonSecondary, inputClass } from '../../components/ui/FormModal'

import { getRoleCompanyAccess, setRoleCompanyAccess } from '../../api/roles'
import { useAuth } from '../../auth/AuthContext'

import type { RoleCompanyAccess as AccessRow } from '../../types/role'

interface RoleCompanyAccessProps {
  roleId: number
  roleName: string
  onClose: () => void
}

const DEALS_NONE = 0
const DEALS_ASSIGNED = 1

function RoleCompanyAccess({ roleId, roleName, onClose }: RoleCompanyAccessProps) {
  const { user: currentUser, refreshUser } = useAuth()

  const [rows, setRows] = useState<AccessRow[]>([])
  const [saved, setSaved] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        setError('')

        const data = await getRoleCompanyAccess(roleId)

        setRows(data)
        setSaved(JSON.stringify(data))
      } catch (error: any) {
        setError(error.response?.data?.detail || 'Unable to load company access.')
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [roleId])

  const change = (companyId: number, patch: Partial<AccessRow>) => {
    setRows((previous) =>
      previous.map((row) => {
        if (row.company_id !== companyId) return row

        const next = { ...row, ...patch }

        // The queue is part of the Deals list, so it needs deal access.
        if (next.deals_access === DEALS_NONE) next.can_view_queue = false

        return next
      })
    )
  }

  const hasChanges = JSON.stringify(rows) !== saved

  const handleSave = async () => {
    try {
      setSaving(true)
      setError('')

      await setRoleCompanyAccess(roleId, rows)

      // Changing your own role changes what you can see straight away.
      if (currentUser?.role_id === roleId) {
        await refreshUser()
      }

      onClose()
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to save company access.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">

        <div className="relative flex items-start gap-4 bg-slate-50 px-6 py-5 pr-14">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Building2 size={20} />
          </span>

          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              Company Access
            </h2>

            <p className="mt-0.5 text-sm text-slate-500">
              {roleName} · which companies' leads and deals this role can see
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto border-t border-slate-200 px-6 py-5">

          {error && <FormError>{error}</FormError>}

          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">
              Loading companies...
            </p>
          ) : rows.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No companies yet.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Company</th>
                      <th className="px-4 py-3">Leads</th>
                      <th className="px-4 py-3">Deals</th>
                      <th className="px-4 py-3">Unassigned deals</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {rows.map((row) => (
                      <tr key={row.company_id}>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {row.company_name}
                        </td>

                        <td className="px-4 py-3">
                          <label className="inline-flex cursor-pointer items-center gap-2 text-slate-700">
                            <input
                              type="checkbox"
                              checked={row.can_view_leads}
                              disabled={saving}
                              onChange={(event) => change(row.company_id, { can_view_leads: event.target.checked })}
                              className="h-4 w-4 rounded border-slate-300 text-red-600"
                            />
                            Can see
                          </label>
                        </td>

                        <td className="px-4 py-3">
                          <select
                            value={row.deals_access}
                            disabled={saving}
                            onChange={(event) => change(row.company_id, { deals_access: Number(event.target.value) })}
                            className={`${inputClass} min-w-[11rem] py-1.5`}
                          >
                            <option value={0}>No deals</option>
                            <option value={1}>Only assigned to them</option>
                            <option value={2}>All deals</option>
                          </select>
                        </td>

                        <td className="px-4 py-3">
                          <label
                            className={`inline-flex items-center gap-2 ${
                              row.deals_access === DEALS_ASSIGNED
                                ? 'cursor-pointer text-slate-700'
                                : 'text-slate-400'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={row.can_view_queue}
                              disabled={saving || row.deals_access !== DEALS_ASSIGNED}
                              onChange={(event) => change(row.company_id, { can_view_queue: event.target.checked })}
                              className="h-4 w-4 rounded border-slate-300 text-red-600"
                            />
                            Can pick up
                          </label>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="text-xs leading-relaxed text-slate-500">
                The role also needs the matching permission (for example
                leads.view or deals.view) to open the Leads and Deals pages.
                A role with companies.view_all sees every company and ignores
                this table.
              </p>
            </>
          )}

        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button type="button" onClick={onClose} disabled={saving} className={buttonSecondary}>
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={loading || saving || !hasChanges}
            className={buttonPrimary}
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>

      </div>
    </div>
  )
}

export default RoleCompanyAccess
