import { useState } from 'react'
import { Layers } from 'lucide-react'

import { Field, FormGrid, FormModal, inputClass } from '../../components/ui/FormModal'

import { createSalaryStructure } from '../../api/salaryStructures'
import { getApiErrorMessage } from '../../api/errors'

interface SalaryStructureFormProps {
    onClose: () => void
    onSuccess: () => void
}

function SalaryStructureForm({
    onClose,
    onSuccess,
}: SalaryStructureFormProps) {
    const [name, setName] = useState('')
    const [code, setCode] = useState('')
    const [description, setDescription] = useState('')
    const [isActive, setIsActive] = useState(true)

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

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
            setLoading(true)

            await createSalaryStructure({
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
                    'Unable to create salary structure.',
                ),
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <FormModal
            icon={Layers}
            title="Create Salary Structure"
            subtitle="Add components to it after creating."
            submitLabel="Create Structure"
            busyLabel="Creating..."
            busy={loading}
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
                        placeholder="e.g. Standard Full-Time"
                    />
                </Field>

                <Field label="Code" required hint="Stored in uppercase and unique per company.">
                    <input
                        type="text"
                        value={code}
                        onChange={(event) =>
                            setCode(event.target.value)
                        }
                        required
                        maxLength={50}
                        className={`${inputClass} uppercase placeholder:normal-case`}
                        placeholder="e.g. STD-FT"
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
                    placeholder="Optional description..."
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

export default SalaryStructureForm
