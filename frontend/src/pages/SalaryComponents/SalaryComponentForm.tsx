import { useState } from 'react'
import { Puzzle } from 'lucide-react'

import { Field, FormGrid, FormModal, inputClass } from '../../components/ui/FormModal'

import { createSalaryComponent } from '../../api/salaryComponents'
import { getApiErrorMessage } from '../../api/errors'
import { COMPONENT_TYPE, COMPONENT_TYPE_OPTIONS } from '../../lib/payroll'

interface SalaryComponentFormProps {
    onClose: () => void
    onSuccess: () => void
}

function SalaryComponentForm({
    onClose,
    onSuccess,
}: SalaryComponentFormProps) {
    const [name, setName] = useState('')
    const [code, setCode] = useState('')
    const [componentType, setComponentType] = useState<number>(
        COMPONENT_TYPE.EARNING,
    )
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

            await createSalaryComponent({
                name: name.trim(),
                code: code.trim(),
                component_type: componentType,
                description: description.trim() || null,
                is_active: isActive,
            })

            onSuccess()
        } catch (err: unknown) {
            setError(
                getApiErrorMessage(
                    err,
                    'Unable to create salary component.',
                ),
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <FormModal
            icon={Puzzle}
            title="Create Salary Component"
            subtitle="Define an earning or deduction building block."
            submitLabel="Create Component"
            busyLabel="Creating..."
            busy={loading}
            error={error}
            onSubmit={handleSubmit}
            onClose={onClose}
        >
            <Field label="Name" required>
                <input
                    type="text"
                    value={name}
                    onChange={(event) =>
                        setName(event.target.value)
                    }
                    required
                    className={inputClass}
                    placeholder="e.g. House Rent Allowance"
                />
            </Field>

            <FormGrid>
                <Field label="Code" required hint="Stored in uppercase and must be unique.">
                    <input
                        type="text"
                        value={code}
                        onChange={(event) =>
                            setCode(event.target.value)
                        }
                        required
                        className={`${inputClass} uppercase placeholder:normal-case`}
                        placeholder="e.g. HRA"
                    />
                </Field>

                <Field label="Type" required>
                    <select
                        value={componentType}
                        onChange={(event) =>
                            setComponentType(
                                Number(event.target.value),
                            )
                        }
                        className={inputClass}
                    >
                        {COMPONENT_TYPE_OPTIONS.map((option) => (
                            <option
                                key={option.value}
                                value={option.value}
                            >
                                {option.label}
                            </option>
                        ))}
                    </select>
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
                        Inactive components cannot be added to salary structures.
                    </span>
                </span>
            </label>
        </FormModal>
    )
}

export default SalaryComponentForm
