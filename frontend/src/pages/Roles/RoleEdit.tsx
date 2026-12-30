import React, { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'

import { Field, FormModal, inputClass } from '../../components/ui/FormModal'

import { getRole, updateRole } from '../../api/roles'
import type { Role, RoleUpdate } from '../../types/role'

interface RoleEditProps {
    roleId: number,
    onClose: () => void,
    onSuccess: () => void
}

function RoleEdit({
    roleId,
    onClose,
    onSuccess
}: RoleEditProps) {
    const [role, setRole] = useState<Role | null>(null)
    const [form, setForm] = useState<RoleUpdate>({
        name: '',
        description: '',
    })

    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        const loadRole = async () => {
            try {
                setLoading(true)
                setError('')

                const data = await getRole(roleId)

                setRole(data)

                setForm({
                    name: data.name,
                    description: data.description ?? '',
                })
            } catch (error: any) {
                if (error.response?.data?.detail) {
                    setError(error.response.data.detail)
                } else {
                    setError('Unable to load role.')
                }
            } finally {
                setLoading(false)
            }
        }

        loadRole()
    }, [roleId])

    const handleChange = (
        event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
        const { name, value } = event.target

        setForm((previous) => ({
            ...previous,
            [name]: value
        }))
    }

    const handleSubmit = async (
        event: React.FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault()

        setError('')

        if (!form.name?.trim()) {
            setError("Role name is required")
            return
        }
        try {
            setSaving(true)

            await updateRole(roleId, {
                name: form.name.trim(),
                description:
                    form.description?.trim() || null,
            })

            onSuccess()
        } catch (error: any) {
            if (error.response?.data?.detail) {
                setError(error.response.data.detail)
            } else {
                setError('Unable to update role.')
            }
        } finally {
            setSaving(false)
        }
    }

    return (
        <FormModal
            icon={ShieldCheck}
            title="Edit Role"
            subtitle={role ? `Role #${role.id}` : 'Update role information.'}
            submitLabel="Save Changes"
            busy={saving}
            loading={loading}
            loadingText="Loading role..."
            error={error}
            onSubmit={handleSubmit}
            onClose={onClose}
        >
            <Field label="Role name" required>
                <input
                    type="text"
                    name="name"
                    value={form.name ?? ''}
                    onChange={handleChange}
                    required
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
                    placeholder="Describe this role..."
                />
            </Field>
        </FormModal>
    )
}

export default RoleEdit
