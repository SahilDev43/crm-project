import type { Permission } from '../../types/permission'

// Permissions are named "<module>.<action>". This file turns that list
// into the grid shown on the Roles page; a permission added to the
// database later shows up by itself, with a name made from its key.

export const MAIN_ACTIONS = ['view', 'create', 'update', 'delete'] as const

const MODULE_LABELS: Record<string, string> = {
  companies: 'Companies',
  leads: 'Leads',
  forms: 'Forms',
  lead_assignments: 'Lead Assignment',
  deals: 'Deals',
  invoices: 'Invoices',
  reports: 'Reports',
  users: 'Users',
  teams: 'Teams',
  attendance: 'Attendance',
  leaves: 'Leaves',
  payroll: 'Payroll',
  employee_salaries: 'Employee Salaries',
  salary_components: 'Salary Components',
  salary_structures: 'Salary Structures',
  roles: 'Roles',
  permissions: 'Permissions',
}

const GROUPS: { label: string, modules: string[] }[] = [
  { label: 'Sales', modules: ['companies', 'leads', 'forms', 'lead_assignments', 'deals', 'invoices', 'reports'] },
  { label: 'People', modules: ['users', 'teams', 'attendance', 'leaves', 'payroll', 'employee_salaries', 'salary_components', 'salary_structures'] },
  { label: 'Administration', modules: ['roles', 'permissions'] },
]

const ACTION_LABELS: Record<string, string> = {
  view_all: 'See every company',
  assign: 'Assign',
  change_status: 'Change status',
  manage: 'Manage',
  manage_members: 'Manage members',
  cancel: 'Cancel',
  issue: 'Issue',
  payments: 'Record payments',
  pay: 'Mark as paid',
  process: 'Run payroll',
  export: 'Export',
  approve: 'Approve',
  attendance: 'Attendance report',
  payroll: 'Payroll report',
  performance: 'Performance report',
  revenue: 'Revenue report',
  sales: 'Sales report',
}

const titleCase = (value: string) =>
  value.replace(/_/g, ' ').replace(/^\w/, (letter) => letter.toUpperCase())

export const actionLabel = (action: string) => ACTION_LABELS[action] ?? titleCase(action)

export interface ModuleRow {
  key: string
  label: string
  // view / create / update / delete, where the module has them
  main: Partial<Record<typeof MAIN_ACTIONS[number], Permission>>
  // everything else, e.g. "assign" or "change_status"
  extra: { action: string, permission: Permission }[]
  all: Permission[]
}

export interface ModuleGroup {
  label: string
  rows: ModuleRow[]
}

export const buildModuleGroups = (permissions: Permission[]): ModuleGroup[] => {
  const rows = new Map<string, ModuleRow>()

  for (const permission of permissions) {
    const dot = permission.name.indexOf('.')
    const key = dot === -1 ? permission.name : permission.name.slice(0, dot)
    const action = dot === -1 ? 'view' : permission.name.slice(dot + 1)

    let row = rows.get(key)

    if (!row) {
      row = { key, label: MODULE_LABELS[key] ?? titleCase(key), main: {}, extra: [], all: [] }
      rows.set(key, row)
    }

    row.all.push(permission)

    if ((MAIN_ACTIONS as readonly string[]).includes(action)) {
      row.main[action as typeof MAIN_ACTIONS[number]] = permission
    } else {
      row.extra.push({ action, permission })
    }
  }

  const groups: ModuleGroup[] = GROUPS.map((group) => ({
    label: group.label,
    rows: group.modules.flatMap((key) => {
      const row = rows.get(key)
      rows.delete(key)
      return row ? [row] : []
    }),
  }))

  // Modules this file does not know about yet.
  if (rows.size > 0) {
    groups.push({ label: 'Other', rows: [...rows.values()] })
  }

  return groups.filter((group) => group.rows.length > 0)
}
