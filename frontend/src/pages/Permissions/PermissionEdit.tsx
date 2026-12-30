import { useEffect, useState } from 'react'
import { KeyRound } from 'lucide-react'

import { Field, FormModal, inputClass } from '../../components/ui/FormModal'

import {
  getPermission,
  updatePermission,
} from '../../api/permissions'

import type {
  Permission,
  PermissionUpdate,
} from '../../types/permission'

interface PermissionEditProps {
  permissionId: number
  onClose: () => void
  onSuccess: () => void
}

function PermissionEdit({
  permissionId,
  onClose,
  onSuccess,
}: PermissionEditProps) {
  const [permission, setPermission] =
    useState<Permission | null>(null)

  const [form, setForm] =
    useState<PermissionUpdate>({
      name: '',
      description: '',
    })

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadPermission = async () => {
      try {
        setLoading(true)
        setError('')

        const data =
          await getPermission(permissionId)

        setPermission(data)

        setForm({
          name: data.name,
          description: data.description ?? '',
        })
      } catch (error: any) {
        if (error.response?.data?.detail) {
          setError(error.response.data.detail)
        } else {
          setError('Unable to load permission.')
        }
      } finally {
        setLoading(false)
      }
    }

    loadPermission()
  }, [permissionId])

  const handleChange = (
    event: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()

    setError('')

    if (!form.name?.trim()) {
      setError('Permission name is required.')
      return
    }

    if (form.name.trim().length < 3) {
      setError(
        'Permission name must be at least 3 characters.'
      )
      return
    }

    if (
      form.description &&
      form.description.length > 100
    ) {
      setError(
        'Description cannot exceed 100 characters.'
      )
      return
    }

    try {
      setSaving(true)

      await updatePermission(
        permissionId,
        {
          name: form.name.trim(),
          description:
            form.description?.trim() || null,
        }
      )

      onSuccess()
    } catch (error: any) {
      if (error.response?.data?.detail) {
        setError(error.response.data.detail)
      } else {
        setError('Unable to update permission.')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormModal
      icon={KeyRound}
      title="Edit Permission"
      subtitle={
        permission
          ? `Editing permission #${permission.id}`
          : 'Update permission information.'
      }
      submitLabel="Save Changes"
      busyLabel="Saving..."
      busy={saving}
      loading={loading}
      loadingText="Loading permission..."
      error={error}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <Field label="Permission name" required>
        <input
          type="text"
          name="name"
          value={form.name ?? ''}
          onChange={handleChange}
          required
          minLength={3}
          maxLength={100}
          className={inputClass}
          placeholder="e.g. users.create"
        />
      </Field>

      <Field label="Description" hint="Maximum 100 characters.">
        <textarea
          name="description"
          value={form.description ?? ''}
          onChange={handleChange}
          maxLength={100}
          rows={4}
          className={`${inputClass} resize-none`}
          placeholder="Describe what this permission allows..."
        />
      </Field>
    </FormModal>
  )
}

export default PermissionEdit
