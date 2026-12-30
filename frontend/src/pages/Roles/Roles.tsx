import { useEffect, useMemo, useState } from 'react'
import { Building2, Check, ChevronRight, KeyRound, Lock, Pencil, Plus, ShieldCheck, Trash2, UserCog, Users } from 'lucide-react'

import Avatar from '../../components/ui/Avatar'
import EmptyState from '../../components/ui/EmptyState'
import StatusPill from '../../components/ui/StatusPill'

import { useAuth } from '../../auth/AuthContext'
import {
  assignRolePermission,
  deleteRole,
  getRoleMembers,
  getRolesOverview,
  removeRolePermission,
  type RoleMember,
  type RoleOverview,
} from '../../api/roles'
import { getPermissions } from '../../api/permissions'
import type { Permission } from '../../types/permission'

import CompanyAccessPanel from './CompanyAccessPanel'
import MemberPermissions from './MemberPermissions'
import PermissionMatrix from './PermissionMatrix'
import RoleDelete from './RoleDelete'
import RoleEdit from './RoleEdit'
import RoleForm from './RoleForm'
import { buildModuleGroups } from './permissionCatalog'

// The permissions endpoint returns at most 100 rows per page.
const getAllPermissions = async (): Promise<Permission[]> => {
  const first = await getPermissions({ page: 1, page_size: 100 })

  const rest = await Promise.all(
    Array.from({ length: Math.max(first.total_pages - 1, 0) }, (_, index) =>
      getPermissions({ page: index + 2, page_size: 100 })
    )
  )

  return [first, ...rest].flatMap((page) => page.items)
}

type Tab = 'permissions' | 'companies' | 'members'

function Roles() {
  const { user: currentUser, hasPermission, refreshUser } = useAuth()
  const canCreate = hasPermission('roles.create')
  const canUpdate = hasPermission('roles.update')
  const canDelete = hasPermission('roles.delete')
  const canSeePermissions = hasPermission('permissions.view')
  const canAssign = canSeePermissions && hasPermission('permissions.assign')

  const [roles, setRoles] = useState<RoleOverview[]>([])
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [tab, setTab] = useState<Tab>('permissions')
  const [members, setMembers] = useState<RoleMember[]>([])
  const [pending, setPending] = useState<Set<number>>(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [justSaved, setJustSaved] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  // Member permissions popup: true = pick a member, a number = that member.
  const [memberPopup, setMemberPopup] = useState<number | true | null>(null)
  const canViewUsers = hasPermission('users.view')
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        setError('')

        const [roleData, permissionData] = await Promise.all([
          getRolesOverview(),
          canSeePermissions ? getAllPermissions() : Promise.resolve([]),
        ])

        setRoles(roleData)
        setPermissions(permissionData)
        setSelectedId((current) =>
          roleData.some((role) => role.id === current) ? current : roleData[0]?.id ?? null
        )
      } catch (error: any) {
        setError(error.response?.data?.detail || 'Unable to load roles.')
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [reloadKey, canSeePermissions])

  const selected = roles.find((role) => role.id === selectedId) ?? null

  useEffect(() => {
    if (selectedId === null) return

    let cancelled = false

    getRoleMembers(selectedId)
      .then((data) => { if (!cancelled) setMembers(data) })
      .catch(() => { if (!cancelled) setMembers([]) })

    return () => { cancelled = true }
  }, [selectedId, reloadKey])

  const groups = useMemo(() => buildModuleGroups(permissions), [permissions])
  const granted = useMemo(() => new Set(selected?.permission_ids ?? []), [selected])
  const viewAllId = permissions.find((permission) => permission.name === 'companies.view_all')?.id

  const markSaved = () => setJustSaved(true)

  // The "Saved" tick fades after a few seconds.
  useEffect(() => {
    if (!justSaved) return

    const timer = setTimeout(() => setJustSaved(false), 3000)

    return () => clearTimeout(timer)
  }, [justSaved])

  // Ticking a box saves it straight away; a failed save is undone.
  const togglePermissions = async (items: Permission[], grant: boolean) => {
    if (!selected) return

    const roleId = selected.id
    const changing = items.filter((item) => granted.has(item.id) !== grant)

    if (changing.length === 0) return

    const ids = changing.map((item) => item.id)

    const apply = (add: number[], remove: number[]) =>
      setRoles((previous) => previous.map((role) =>
        role.id === roleId
          ? { ...role, permission_ids: [...role.permission_ids.filter((id) => !remove.includes(id)), ...add] }
          : role
      ))

    setError('')
    setPending((previous) => new Set([...previous, ...ids]))
    apply(grant ? ids : [], grant ? [] : ids)

    const results = await Promise.allSettled(
      changing.map((item) =>
        grant ? assignRolePermission(roleId, item.id) : removeRolePermission(roleId, item.id)
      )
    )

    const failed = changing.filter((_, index) => results[index].status === 'rejected').map((item) => item.id)

    if (failed.length > 0) {
      apply(grant ? [] : failed, grant ? failed : [])
      const reason: any = results.find((result) => result.status === 'rejected')
      setError(reason?.reason?.response?.data?.detail || 'Some changes could not be saved.')
    }

    if (failed.length < changing.length) markSaved()

    setPending((previous) => {
      const next = new Set(previous)
      ids.forEach((id) => next.delete(id))
      return next
    })

    // Changing your own role changes what you can open right now.
    if (currentUser?.role_id === roleId) await refreshUser()
  }

  const handleDelete = async () => {
    if (!selected) return

    try {
      setDeleting(true)
      setError('')

      await deleteRole(selected.id)

      setConfirmDelete(false)
      setReloadKey((key) => key + 1)
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to delete role.')
    } finally {
      setDeleting(false)
    }
  }

  const usersWithRoles = roles.reduce((sum, role) => sum + role.user_count, 0)

  const tabs: { key: Tab, label: string, icon: typeof Lock }[] = [
    { key: 'permissions', label: 'Permissions', icon: Lock },
    { key: 'companies', label: 'Company access', icon: Building2 },
    { key: 'members', label: `Members (${selected?.user_count ?? 0})`, icon: Users },
  ]

  return (
    <div className="p-6">

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Roles &amp; Permissions</h1>
          <p className="mt-1 text-sm text-slate-500">
            A role decides what its people can open and do. Tick a box and it is saved.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canSeePermissions && canViewUsers && (
            <button
              type="button"
              onClick={() => setMemberPopup(true)}
              className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <UserCog size={16} />
              Member permissions
            </button>
          )}

          {canCreate && (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700"
            >
              <Plus size={17} />
              New Role
            </button>
          )}
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Roles', value: roles.length, icon: ShieldCheck },
          { label: 'People with a role', value: usersWithRoles, icon: Users },
          { label: 'Permissions', value: permissions.length || '—', icon: KeyRound },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-600">
              <Icon size={19} />
            </span>
            <div>
              <p className="text-2xl font-semibold leading-7 tracking-tight text-slate-900">{loading ? '…' : value}</p>
              <p className="text-xs text-slate-500">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {error && !confirmDelete && (
        <div className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
      )}

      {loading ? (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading roles...</div>
      ) : roles.length === 0 ? (
        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <EmptyState icon={UserCog} title="No roles yet" hint="Add a role, tick what it may do, then give it to your users." />
        </div>
      ) : (
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[19rem_minmax(0,1fr)]">

          <div className="space-y-2.5">
            <p className="px-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-slate-500">Roles</p>

            {roles.map((role) => {
              const active = role.id === selectedId

              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => { setSelectedId(role.id); setError('') }}
                  aria-current={active}
                  className={`role-card flex w-full items-center gap-3 rounded-xl border bg-white px-4 py-3.5 text-left ${
                    active ? 'border-red-500 ring-1 ring-red-500' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{role.name}</p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">{role.description || 'No description'}</p>

                    <p className="mt-2 flex items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1"><Users size={13} /> {role.user_count}</span>
                      <span className="inline-flex items-center gap-1"><Lock size={13} /> {role.permission_ids.length}</span>
                    </p>
                  </div>

                  <ChevronRight size={16} className={active ? 'text-red-500' : 'text-slate-400'} />
                </button>
              )
            })}
          </div>

          {selected && (
            <div className="min-w-0 space-y-4">

              <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4">
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-semibold tracking-tight text-slate-900">{selected.name}</h2>
                  <p className="mt-0.5 text-sm text-slate-500">{selected.description || 'No description'}</p>
                </div>

                <div className="flex items-center gap-2">
                  {justSaved && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                      <Check size={14} /> Saved
                    </span>
                  )}

                  {canUpdate && (
                    <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                      <Pencil size={14} /> Edit
                    </button>
                  )}

                  {canDelete && (
                    <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50">
                      <Trash2 size={14} /> Delete
                    </button>
                  )}
                </div>
              </div>

              <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-200/60 p-1">
                {tabs.map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTab(key)}
                    aria-pressed={tab === key}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${
                      tab === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon size={14} /> {label}
                  </button>
                ))}
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                {tab === 'permissions' && (
                  !canSeePermissions ? (
                    <p className="p-8 text-center text-sm text-slate-500">You do not have permission to see what this role may do.</p>
                  ) : (
                    <>
                      <div className="px-5 py-4">
                        <h3 className="text-sm font-semibold text-slate-900">What this role can do</h3>
                        <p className="mt-0.5 text-sm text-slate-500">
                          {canAssign
                            ? 'Tick the box next to a module to allow everything in it. Changes are saved automatically.'
                            : 'You can look, but not change these.'}
                        </p>
                      </div>

                      <PermissionMatrix
                        groups={groups}
                        granted={granted}
                        pending={pending}
                        readOnly={!canAssign}
                        onToggle={togglePermissions}
                      />
                    </>
                  )
                )}

                {tab === 'companies' && (
                  <CompanyAccessPanel
                    key={selected.id}
                    roleId={selected.id}
                    seesEverything={viewAllId !== undefined && granted.has(viewAllId)}
                    readOnly={!canAssign}
                    onSaved={async () => {
                      markSaved()
                      if (currentUser?.role_id === selected.id) await refreshUser()
                    }}
                    onError={setError}
                  />
                )}

                {tab === 'members' && (
                  members.length === 0 ? (
                    <EmptyState icon={Users} title="Nobody has this role" hint="Give it to someone from the Users page." />
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {members.map((member) => (
                        <li key={member.id} className="flex items-center gap-3 px-5 py-3">
                          <Avatar name={`${member.first_name} ${member.last_name}`} size="sm" />

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-slate-900">{member.first_name} {member.last_name}</p>
                            <p className="truncate text-xs text-slate-500">{member.email}</p>
                          </div>

                          <StatusPill label={member.is_active ? 'Active' : 'Inactive'} tone={member.is_active ? 'green' : 'slate'} />

                          {canSeePermissions && canViewUsers && (
                            <button
                              type="button"
                              onClick={() => setMemberPopup(member.id)}
                              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Permissions
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )
                )}
              </div>

            </div>
          )}
        </div>
      )}

      {memberPopup !== null && (
        <MemberPermissions
          groups={groups}
          initialUserId={memberPopup === true ? undefined : memberPopup}
          readOnly={!canAssign}
          onClose={() => setMemberPopup(null)}
        />
      )}

      {showCreate && (
        <RoleForm
          onClose={() => setShowCreate(false)}
          onSuccess={() => {
            setShowCreate(false)
            setReloadKey((key) => key + 1)
          }}
        />
      )}

      {editing && selected && (
        <RoleEdit
          roleId={selected.id}
          onClose={() => setEditing(false)}
          onSuccess={() => {
            setEditing(false)
            setReloadKey((key) => key + 1)
          }}
        />
      )}

      {confirmDelete && selected && (
        <RoleDelete
          roleName={selected.name}
          loading={deleting}
          error={error}
          onClose={() => { setConfirmDelete(false); setError('') }}
          onConfirm={handleDelete}
        />
      )}

    </div>
  )
}

export default Roles
