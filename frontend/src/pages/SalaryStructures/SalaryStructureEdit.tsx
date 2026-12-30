import { useEffect, useState } from 'react'
import { Layers } from 'lucide-react'

import { Field, FormGrid, FormModal, inputClass } from '../../components/ui/FormModal'

import {
    getSalaryStructure,
    updateSalaryStructure,
} from '../../api/salaryStructures'
import { getApiErrorMessage } from '../../api/errors'

interface SalaryStructureEditProps {
    structureId: number
    onClose: () => void
    onSuccess: () => void
}

function SalaryStructureEdit({
    structureId,
    onClose,
    onSuccess,
}: SalaryStructureEditProps) {
    const [name, setName] = useState('')
    const [code, setCode] = useState('')
    const [description, setDescription] = useState('')
    const [isActive, setIsActive] = useState(true)

    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        const loadStructure = async () => {
            try {
                setLoading(true)
                setError('')

                const data = await getSalaryStructure(structureId)

                setName(data.name)
                setCode(data.code)
                setDescription(data.description ?? '')
                setIsActive(data.is_active)
            } catch (err: unknown) {
                setError(
                    getApiErrorMessage(
                        err,
                        'Unable to load salary structure.',
                    ),
                )
            } finally {
                setLoading(false)
            }
        }

        void loadStructure()
    }, [structureId])

    const handleSubmit = async (
        event: React.FormEvent<HTMLFormElement>,
    ) => {
        event.preventDefault()

        setError('')

        if (!name.trim()) {
            setError('Name is required.')
            return
        }

        if (!code.trim()) {
            setError('Code is required.')
            return
        }

        try {
            setSaving(true)

            await updateSalaryStructure(structureId, {
                name: name.trim(),
                code: code.trim(),
                description: description.trim() || null,
                is_active: isActive,
            })

            onSuccess()
        } catch (err: unknown) {
            setError(
                getApiErrorMessage(
                    err,
                    'Unable to update salary structure.',
                ),
            )
        } finally {
            setSaving(false)
        }
    }

    return (
        <FormModal
            icon={Layers}
            title="Edit Salary Structure"
            subtitle={`Editing structure #${structureId}`}
            submitLabel="Save Changes"
            busyLabel="Saving..."
            busy={saving}
            loading={loading}
            loadingText="Loading salary structure..."
            error={error}
            onSubmit={handleSubmit}
            onClose={onClose}
        >
            <FormGrid>
                <Field label="Name" required>
                    <input
                        type="text"
                        value={name}
                        onChange={(event) =>
                            setName(event.target.value)
                        }
                        required
                        maxLength={150}
                        className={inputClass}
                    />
                </Field>

                <Field label="Code" required>
                    <input
                        type="text"
                        value={code}
                        onChange={(event) =>
                            setCode(event.target.value)
                        }
                        required
                        maxLength={50}
                        className={`${inputClass} uppercase placeholder:normal-case`}
                    />
                </Field>
            </FormGrid>

            <Field label="Description">
                <textarea
                    value={description}
                    onChange={(event) =>
                        setDescription(event.target.value)
                    }
                    rows={3}
                    className={`${inputClass} resize-none`}
                />
            </Field>

            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 px-3.5 py-3">
                <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(event) =>
                        setIsActive(event.target.checked)
                    }
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
                />

                <span>
                    <span className="block text-sm font-medium text-slate-800">
                        Active
                    </span>
                    <span className="block text-xs text-slate-500">
                        Only active structures can be assigned to employees.
                    </span>
                </span>
            </label>
        </FormModal>
    )
}

export default SalaryStructureEdit
