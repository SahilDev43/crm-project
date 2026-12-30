import { useEffect, useState } from 'react'
import { ShieldCheck, X } from 'lucide-react'

import { FormError, buttonPrimary, buttonSecondary } from '../../components/ui/FormModal'

import {
  getRolePermissions,
  assignRolePermission,
  removeRolePermission,
} from '../../api/roles'

import { getPermissions } from '../../api/permissions'

import { useAuth } from '../../auth/AuthContext'

import type { Permission } from '../../types/permission'

// The permissions endpoint returns at most 100 rows per page; read every
// page so permissions past the first hundred can be assigned too.
const PERMISSION_PAGE_SIZE = 100

const getAllPermissions = async (): Promise<Permission[]> => {
  const first = await getPermissions({
    page: 1,
    page_size: PERMISSION_PAGE_SIZE,
  })

  const rest = await Promise.all(
    Array.from(
      { length: Math.max(first.total_pages - 1, 0) },
      (_, index) =>
        getPermissions({
          page: index + 2,
          page_size: PERMISSION_PAGE_SIZE,
        }),
    ),
  )

  return [first, ...rest].flatMap((page) => page.items)
}

interface RolePermissionsProps {
  roleId: number
  roleName: string
  onClose: () => void
}

function RolePermissions({
  roleId,
  roleName,
  onClose,
}: RolePermissionsProps) {
  const { user: currentUser, refreshUser } = useAuth()

  const [permissions, setPermissions] = useState<Permission[]>([])
  const [initialIds, setInitialIds] = useState<Set<number>>(new Set())
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState('')

  // `keepError` is used after a partly failed save: the lists are re-read
  // from the server, but the message explaining what happened stays.
  const loadPermissions = async (keepError = false) => {
    try {
      setLoading(true)

      if (!keepError) {
        setError('')
      }

      const [allPermissions, rolePermissions] =
        await Promise.all([
          getAllPermissions(),
          getRolePermissions(roleId),
        ])

      const assignedIds = new Set(
        rolePermissions.map((permission) => permission.id)
      )

      setPermissions(allPermissions)
      setInitialIds(assignedIds)
      setSelectedIds(new Set(assignedIds))
    } catch (error: any) {
      if (error.response?.data?.detail) {
        setError(error.response.data.detail)
      } else {
        setError('Unable to load permissions.')
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPermissions()
  }, [roleId])

  const isSelected = (permissionId: number) => {
    return selectedIds.has(permissionId)
  }

  const toggleSelected = (permissionId: number) => {
    setSelectedIds((previous) => {
      const next = new Set(previous)

      if (next.has(permissionId)) {
        next.delete(permissionId)
      } else {
        next.add(permissionId)
      }

      return next
    })
  }

  const hasChanges =
    selectedIds.size !== initialIds.size ||
    [...selectedIds].some((id) => !initialIds.has(id))

  const handleSave = async () => {
    try {
      setSaving(true)
      setError('')

      const toAdd = [...selectedIds].filter(
        (id) => !initialIds.has(id)
      )

      const toRemove = [...initialIds].filter(
        (id) => !selectedIds.has(id)
      )

      // Each change is its own request, so some can succeed while others
      // fail.  Wait for all of them, then work from what the server has.
      const results = await Promise.allSettled([
        ...toAdd.map((permissionId) =>
          assignRolePermission(roleId, permissionId)
        ),
        ...toRemove.map((permissionId) =>
          removeRolePermission(roleId, permissionId)
        ),
      ])

      // Changing your own role changes what you may see and do.
      if (currentUser?.role_id === roleId) {
        void refreshUser()
      }

      const failures = results.filter(
        (result): result is PromiseRejectedResult =>
          result.status === 'rejected'
      )

      if (failures.length > 0) {
        const detail = failures[0].reason?.response?.data?.detail

        setError(
          `${failures.length} of ${results.length} changes could not be saved${
            typeof detail === 'string' ? ` (${detail})` : ''
          }. The list now shows what is saved.`
        )

        await loadPermissions(true)
        return
      }

      onClose()
    } catch (error: any) {
      if (error.response?.data?.detail) {
        setError(error.response.data.detail)
      } else {
        setError('Unable to update role permissions.')
      }
    } finally {
      setSaving(false)
    }
  }

  // Built by hand in the FormModal look: saving here is a button click,
  // not a form submit, so the shared form shell is not used.
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Manage Permissions"
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
      >

        <div className="relative flex items-start gap-4 bg-gradient-to-b from-slate-50 to-white px-6 pb-5 pt-6 pr-14">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
            <ShieldCheck size={20} />
          </span>

          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              Manage Permissions
            </h2>

            <p className="mt-0.5 text-sm text-slate-500">
              {roleName}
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

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto border-t border-slate-200 px-6 py-5">

          {error && <FormError>{error}</FormError>}

          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">
              Loading permissions...
            </p>
          ) : permissions.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No permissions available.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">

              {permissions.map((permission) => {
                const selected = isSelected(
                  permission.id
                )

                return (
                  <label
                    key={permission.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-3 ${
                      selected
                        ? 'border-slate-300 bg-slate-50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >

                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={saving}
                      onChange={() =>
                        toggleSelected(
                          permission.id
                        )
                      }
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-red-600"
                    />

                    <span className="min-w-0 flex-1">

                      <span className="block break-words text-sm font-medium text-slate-900">
                        {permission.name}
                      </span>

                      {permission.description && (
                        <span className="mt-0.5 block text-xs text-slate-500">
                          {permission.description}
                        </span>
                      )}

                    </span>

                  </label>
                )
              })}

            </div>
          )}

        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">

          <div className="min-w-0 text-sm text-slate-500">
            {!loading && permissions.length > 0 && (
              <>{selectedIds.size} of {permissions.length} selected</>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className={buttonSecondary}
            >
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

    </div>
  )
}

export default RolePermissions
