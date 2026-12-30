import { useState } from 'react'
import { KeyRound } from 'lucide-react'

import { Field, FormModal, inputClass } from '../../components/ui/FormModal'

import { createPermission } from '../../api/permissions'
import type { PermissionCreate } from '../../types/permission'

interface PermissionFormProps {
  onClose: () => void
  onSuccess: () => void
}

function PermissionForm({
  onClose,
  onSuccess,
}: PermissionFormProps) {
  const [form, setForm] = useState<PermissionCreate>({
    name: '',
    description: '',
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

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

    if (form.name.trim().length < 3) {
      setError('Permission name must be at least 3 characters.')
      return
    }

    if (form.description && form.description.length > 100) {
      setError('Description cannot exceed 100 characters.')
      return
    }

    try {
      setLoading(true)

      await createPermission({
        name: form.name.trim(),
        description: form.description?.trim() || null,
      })

      onSuccess()
    } catch (error: any) {
      if (error.response?.data?.detail) {
        setError(error.response.data.detail)
      } else {
        setError('Unable to create permission.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormModal
      icon={KeyRound}
      title="Add Permission"
      subtitle="Create a new CRM permission."
      submitLabel="Create Permission"
      busyLabel="Creating..."
      busy={loading}
      error={error}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <Field label="Permission name" required>
        <input
          type="text"
          name="name"
          value={form.name}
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

export default PermissionForm
