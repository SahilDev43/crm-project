import { useEffect, useMemo, useState } from 'react'
import { UserCog, X } from 'lucide-react'

import { FormError, buttonPrimary, buttonSecondary, inputClass } from '../../components/ui/FormModal'

import { useAuth } from '../../auth/AuthContext'
import { getUsers } from '../../api/users'
import {
  getMemberPermissions,
  resetMemberPermissions,
  setMemberPermissions,
  type MemberPermissions as MemberState,
} from '../../api/roles'
import type { Permission } from '../../types/permission'
import type { User } from '../../types/user'

import PermissionMatrix from './PermissionMatrix'
import type { ModuleGroup } from './permissionCatalog'

interface MemberPermissionsProps {
  groups: ModuleGroup[]
  initialUserId?: number
  readOnly: boolean
  onClose: () => void
}

const NONE = new Set<number>()

function MemberPermissions({ groups, initialUserId, readOnly, onClose }: MemberPermissionsProps) {
  const { user: currentUser, refreshUser } = useAuth()

  const [users, setUsers] = useState<User[]>([])
  const [userId, setUserId] = useState(initialUserId ? String(initialUserId) : '')
  const [state, setState] = useState<MemberState | null>(null)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    getUsers({ page_size: 100 })
      .then((data) => setUsers(data.items))
      .catch(() => setError('Unable to load the members list.'))
  }, [])

  const load = async (id: string) => {
    setUserId(id)
    setState(null)
    setMessage('')
    setError('')

    if (!id) return

    try {
      setLoading(true)

      const data = await getMemberPermissions(Number(id))

      setState(data)
      setSelected(new Set(data.permission_ids))
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to load this member.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // Runs once for the member the popup was opened for.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (initialUserId) load(String(initialUserId))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUserId])

  const roleIds = useMemo(() => new Set(state?.role_permission_ids ?? []), [state])

  // How the ticks differ from the member's role right now.
  const added = [...selected].filter((id) => !roleIds.has(id)).length
  const removed = [...roleIds].filter((id) => !selected.has(id)).length
  const savedIds = useMemo(() => new Set(state?.permission_ids ?? []), [state])
  const dirty = selected.size !== savedIds.size || [...selected].some((id) => !savedIds.has(id))

  const toggle = (items: Permission[], grant: boolean) => {
    setMessage('')
    setSelected((previous) => {
      const next = new Set(previous)
      items.forEach((item) => grant ? next.add(item.id) : next.delete(item.id))
      return next
    })
  }

  const finish = async (data: MemberState, text: string) => {
    setState(data)
    setSelected(new Set(data.permission_ids))
    setMessage(text)

    // Changing your own permissions changes what you can open right now.
    if (currentUser?.id === data.user_id) await refreshUser()
  }

  const handleSave = async () => {
    if (!state) return

    try {
      setSaving(true)
      setError('')
      await finish(await setMemberPermissions(state.user_id, [...selected]), 'Saved.')
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to save.')
    } finally {
      setSaving(false)
    }
  }

  const handleReset = async () => {
    if (!state) return

    try {
      setSaving(true)
      setError('')
      await finish(await resetMemberPermissions(state.user_id), 'Back to their role permissions.')
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Unable to reset.')
    } finally {
      setSaving(false)
    }
  }

  const hasOverrides = Boolean(state && (state.added_ids.length > 0 || state.removed_ids.length > 0))

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">

        <div className="relative flex items-start gap-4 bg-slate-50 px-6 py-5 pr-14">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
            <UserCog size={20} />
          </span>

          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">Member permissions</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              What one member can do in the end. A change here applies to them only, not to their role or anyone else.
            </p>
          </div>

          <button type="button" onClick={onClose} disabled={saving} aria-label="Close" className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 disabled:opacity-50">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3 border-t border-slate-200 px-6 py-4">
          {error && <FormError>{error}</FormError>}

          <select value={userId} onChange={(event) => load(event.target.value)} disabled={saving} aria-label="Member" className={inputClass}>
            <option value="">Select a member</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>{user.first_name} {user.last_name} ({user.email})</option>
            ))}
          </select>

          {state && (
            <p className="text-sm text-slate-600">
              Role: <span className="font-medium text-slate-900">{state.role_name ?? 'None yet'}</span>
            </p>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto border-t border-slate-200">
          {loading ? (
            <p className="p-10 text-center text-sm text-slate-500">Loading permissions...</p>
          ) : !state ? (
            <p className="p-10 text-center text-sm text-slate-500">Choose a member to see what they can do.</p>
          ) : (
            <PermissionMatrix
              groups={groups}
              granted={selected}
              pending={NONE}
              readOnly={readOnly || saving}
              onToggle={toggle}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <p className="text-sm text-slate-500">
            {!state
              ? ''
              : message && !dirty
                ? message
                : added === 0 && removed === 0
                  ? 'Same as their role.'
                  : `${added} more and ${removed} fewer than their role.`}
          </p>

          {!readOnly && (
            <div className="flex items-center gap-2">
              <button type="button" onClick={handleReset} disabled={!state || saving || (!hasOverrides && !dirty)} className={buttonSecondary}>
                Use role permissions
              </button>

              <button type="button" onClick={handleSave} disabled={!state || saving || !dirty} className={buttonPrimary}>
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          )}
        </div>

      </div>
    </div>
  )
}

export default MemberPermissions
