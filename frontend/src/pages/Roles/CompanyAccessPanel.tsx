import { useEffect, useState } from 'react'

import { inputClass } from '../../components/ui/FormModal'
import { getRoleCompanyAccess, setRoleCompanyAccess } from '../../api/roles'
import type { RoleCompanyAccess } from '../../types/role'

interface CompanyAccessPanelProps {
  roleId: number
  // True when the role has companies.view_all: the table is then ignored.
  seesEverything: boolean
  readOnly: boolean
  onSaved: () => void
  onError: (message: string) => void
}

const DEALS_NONE = 0
const DEALS_ASSIGNED = 1

function CompanyAccessPanel({ roleId, seesEverything, readOnly, onSaved, onError }: CompanyAccessPanelProps) {
  const [rows, setRows] = useState<RoleCompanyAccess[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      try {
        setLoading(true)
        const data = await getRoleCompanyAccess(roleId)
        if (!cancelled) setRows(data)
      } catch (error: any) {
        if (!cancelled) onError(error.response?.data?.detail || 'Unable to load company access.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()

    return () => { cancelled = true }
    // onError is recreated by the parent on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleId])

  // Every change is saved straight away.
  const change = async (companyId: number, patch: Partial<RoleCompanyAccess>) => {
    const previous = rows

    const next = rows.map((row) => {
      if (row.company_id !== companyId) return row

      const updated = { ...row, ...patch }

      // Picking up from the queue only makes sense for "assigned only".
      if (updated.deals_access !== DEALS_ASSIGNED) updated.can_view_queue = false

      return updated
    })

    setRows(next)

    try {
      setSaving(true)
      setRows(await setRoleCompanyAccess(roleId, next))
      onSaved()
    } catch (error: any) {
      setRows(previous)
      onError(error.response?.data?.detail || 'Unable to save company access.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <p className="p-8 text-center text-sm text-slate-500">Loading companies...</p>
  }

  if (rows.length === 0) {
    return <p className="p-8 text-center text-sm text-slate-500">No companies yet.</p>
  }

  return (
    <div>
      {seesEverything && (
        <div className="mx-5 mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          This role has "See every company" switched on under Companies, so it sees all leads and deals and this table is ignored.
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left">
          <thead>
            <tr>
              <th>Company</th>
              <th>Leads</th>
              <th>Deals</th>
              <th>Unassigned deals</th>
            </tr>
          </thead>

          <tbody>
            {rows.map((row) => (
              <tr key={row.company_id}>
                <td className="font-medium text-slate-900">{row.company_name}</td>

                <td>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      checked={row.can_view_leads}
                      disabled={readOnly || saving}
                      onChange={(event) => change(row.company_id, { can_view_leads: event.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-red-600"
                    />
                    Can see
                  </label>
                </td>

                <td>
                  <select
                    value={row.deals_access}
                    disabled={readOnly || saving}
                    onChange={(event) => change(row.company_id, { deals_access: Number(event.target.value) })}
                    className={`${inputClass} min-w-[11rem] py-1.5`}
                  >
                    <option value={DEALS_NONE}>No deals</option>
                    <option value={DEALS_ASSIGNED}>Only assigned to them</option>
                    <option value={2}>All deals</option>
                  </select>
                </td>

                <td>
                  <label className={`inline-flex items-center gap-2 ${row.deals_access === DEALS_ASSIGNED ? 'cursor-pointer text-slate-700' : 'text-slate-400'}`}>
                    <input
                      type="checkbox"
                      checked={row.can_view_queue}
                      disabled={readOnly || saving || row.deals_access !== DEALS_ASSIGNED}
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

      <p className="px-5 py-4 text-xs leading-relaxed text-slate-500">
        Decides which companies' leads and deals this role sees. The role still needs Leads or Deals ticked under Permissions to open those pages.
      </p>
    </div>
  )
}

export default CompanyAccessPanel
