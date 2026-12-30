import { useState } from 'react'
import { ShieldCheck } from 'lucide-react'

import { Field, FormModal, inputClass } from '../../components/ui/FormModal'

import { createRole } from '../../api/roles'
import type { RoleCreate } from '../../types/role'

interface RoleFormProps {
  onClose: () => void
  onSuccess: () => void
}

function RoleForm({
  onClose,
  onSuccess,
}: RoleFormProps) {
  const [form, setForm] = useState<RoleCreate>({
    name: '',
    description: '',
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleChange = (
    event: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>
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

    if (!form.name.trim()) {
      setError('Role name is required.')
      return
    }

    try {
      setLoading(true)

      await createRole({
        name: form.name.trim(),
        description: form.description?.trim() || null,
      })

      onSuccess()
    } catch (error: any) {
      if (error.response?.data?.detail) {
        setError(error.response.data.detail)
      } else {
        setError('Unable to create role.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <FormModal
      icon={ShieldCheck}
      title="Add Role"
      subtitle="Create a new CRM role."
      submitLabel="Create Role"
      busyLabel="Creating..."
      busy={loading}
      error={error}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <Field label="Role name" required>
        <input
          type="text"
          name="name"
          value={form.name}
          onChange={handleChange}
          required
          minLength={1}
          className={inputClass}
          placeholder="e.g. Sales Manager"
        />
      </Field>

      <Field label="Description">
        <textarea
          name="description"
          value={form.description ?? ''}
          onChange={handleChange}
          rows={4}
          className={`${inputClass} resize-none`}
          placeholder="Describe what this role is responsible for..."
        />
      </Field>
    </FormModal>
  )
}

export default RoleForm
