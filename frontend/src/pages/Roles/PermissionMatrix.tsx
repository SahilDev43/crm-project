import type React from 'react'
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react'

import type { Permission } from '../../types/permission'
import { MAIN_ACTIONS, actionLabel, type ModuleGroup, type ModuleRow } from './permissionCatalog'

interface PermissionMatrixProps {
  groups: ModuleGroup[]
  granted: Set<number>
  // Permission ids being saved right now.
  pending: Set<number>
  readOnly: boolean
  onToggle: (permissions: Permission[], grant: boolean) => void
}

const COLUMNS = [
  { action: 'view', label: 'View', icon: Eye, tone: 'text-blue-600' },
  { action: 'create', label: 'Create', icon: Plus, tone: 'text-emerald-600' },
  { action: 'update', label: 'Update', icon: Pencil, tone: 'text-amber-600' },
  { action: 'delete', label: 'Delete', icon: Trash2, tone: 'text-rose-600' },
] as const

function PermissionMatrix({ groups, granted, pending, readOnly, onToggle }: PermissionMatrixProps) {
  const isBusy = (row: ModuleRow) => row.all.some((permission) => pending.has(permission.id))

  return (
    <div className="overflow-x-auto">
      <table className="perm-matrix w-full min-w-[640px] text-left">
        <thead>
          <tr>
            <th>Module</th>
            {COLUMNS.map(({ action, label, icon: Icon, tone }) => (
              <th key={action} className="w-20 text-center">
                <span className="inline-flex flex-col items-center gap-1">
                  <Icon size={14} className={tone} />
                  {label}
                </span>
              </th>
            ))}
            <th>More</th>
          </tr>
        </thead>

        <tbody>
          {groups.map((group) => (
            <GroupRows key={group.label} label={group.label}>
              {group.rows.map((row) => {
                const count = row.all.filter((permission) => granted.has(permission.id)).length
                const allOn = count === row.all.length

                return (
                  <tr key={row.key}>
                    <td>
                      <label className={`inline-flex items-center gap-2.5 ${readOnly ? '' : 'cursor-pointer'}`}>
                        <input
                          type="checkbox"
                          checked={allOn}
                          ref={(node) => { if (node) node.indeterminate = count > 0 && !allOn }}
                          disabled={readOnly || isBusy(row)}
                          onChange={() => onToggle(row.all, !allOn)}
                          title={allOn ? 'Remove everything in this module' : 'Allow everything in this module'}
                          className="h-4 w-4 rounded border-slate-300 text-red-600"
                        />
                        <span className="whitespace-nowrap font-medium text-slate-900">{row.label}</span>
                      </label>
                    </td>

                    {MAIN_ACTIONS.map((action) => {
                      const permission = row.main[action]

                      return (
                        <td key={action} className="text-center">
                          {permission ? (
                            <input
                              type="checkbox"
                              checked={granted.has(permission.id)}
                              disabled={readOnly || pending.has(permission.id)}
                              onChange={(event) => onToggle([permission], event.target.checked)}
                              title={permission.description || permission.name}
                              aria-label={`${row.label}: ${action}`}
                              className="h-4 w-4 rounded border-slate-300 text-red-600"
                            />
                          ) : (
                            <span className="text-slate-300">–</span>
                          )}
                        </td>
                      )
                    })}

                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        {row.extra.map(({ action, permission }) => {
                          const on = granted.has(permission.id)

                          return (
                            <button
                              key={permission.id}
                              type="button"
                              aria-pressed={on}
                              disabled={readOnly || pending.has(permission.id)}
                              onClick={() => onToggle([permission], !on)}
                              title={permission.description || permission.name}
                              className={`rounded-full border px-2.5 py-1 text-xs font-medium disabled:cursor-default ${
                                on
                                  ? 'border-red-200 bg-red-50 text-red-700'
                                  : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700'
                              }`}
                            >
                              {actionLabel(action)}
                            </button>
                          )
                        })}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </GroupRows>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function GroupRows({ label, children }: { label: string, children: React.ReactNode }) {
  return (
    <>
      <tr className="perm-group">
        <td colSpan={6}>{label}</td>
      </tr>
      {children}
    </>
  )
}

export default PermissionMatrix
