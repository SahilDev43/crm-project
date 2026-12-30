import { useMemo, useState } from 'react'
import { Calculator } from 'lucide-react'

import { Field, FormGrid, FormModal, inputClass } from '../../components/ui/FormModal'

import { addSalaryStructureComponent } from '../../api/salaryStructures'
import { getApiErrorMessage } from '../../api/errors'
import {
    CALCULATION_BASE,
    CALCULATION_BASE_OPTIONS,
    CALCULATION_TYPE,
    CALCULATION_TYPE_OPTIONS,
    componentTypeLabel,
} from '../../lib/payroll'
import type { SalaryComponent } from '../../types/salaryComponent'
import type {
    SalaryStructureComponent,
    SalaryStructureComponentCreate,
} from '../../types/salaryStructure'

interface StructureComponentFormProps {
    structureId: number
    /** Active salary components not already attached to the structure. */
    availableComponents: SalaryComponent[]
    /** Components already in the structure — usable as a percentage base. */
    existingComponents: SalaryStructureComponent[]
    resolveComponent: (id: number) => SalaryComponent | undefined
    onClose: () => void
    onSuccess: () => void
}

function StructureComponentForm({
    structureId,
    availableComponents,
    existingComponents,
    resolveComponent,
    onClose,
    onSuccess,
}: StructureComponentFormProps) {
    const [salaryComponentId, setSalaryComponentId] = useState('')
    const [calculationType, setCalculationType] = useState<number>(
        CALCULATION_TYPE.FIXED,
    )
    const [calculationBase, setCalculationBase] = useState<number>(
        CALCULATION_BASE.BASIC,
    )
    const [baseComponentId, setBaseComponentId] = useState('')
    const [value, setValue] = useState('')
    const [isActive, setIsActive] = useState(true)

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const isPercentage = calculationType === CALCULATION_TYPE.PERCENTAGE
    const needsBaseComponent =
        isPercentage && calculationBase === CALCULATION_BASE.COMPONENT

    const baseComponentChoices = useMemo(
        () =>
            existingComponents
                .map((entry) => ({
                    id: entry.salary_component_id,
                    component: resolveComponent(entry.salary_component_id),
                }))
                .filter((entry) => entry.component !== undefined),
        [existingComponents, resolveComponent],
    )

    const handleSubmit = async (
        event: React.FormEvent<HTMLFormElement>,
    ) => {
        event.preventDefault()

        setError('')

        if (!salaryComponentId) {
            setError('Select a salary component.')
            return
        }

        if (value.trim() === '' || Number.isNaN(Number(value))) {
            setError('Enter a valid numeric value.')
            return
        }

        if (Number(value) < 0) {
            setError('Value cannot be negative.')
            return
        }

        if (needsBaseComponent && !baseComponentId) {
            setError('Select the base component for this percentage.')
            return
        }

        const payload: SalaryStructureComponentCreate = {
            salary_component_id: Number(salaryComponentId),
            calculation_type: calculationType,
            value: value.trim(),
            is_active: isActive,
        }

        if (isPercentage) {
            payload.calculation_base = calculationBase

            if (needsBaseComponent) {
                payload.calculation_base_component_id = Number(baseComponentId)
            }
        }

        try {
            setLoading(true)

            await addSalaryStructureComponent(structureId, payload)

            onSuccess()
        } catch (err: unknown) {
            setError(
                getApiErrorMessage(
                    err,
                    'Unable to add component to structure.',
                ),
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <FormModal
            icon={Calculator}
            title="Add Structure Component"
            subtitle="Defines a calculation rule — payroll processing computes the amount."
            submitLabel="Add Component"
            busyLabel="Adding..."
            busy={loading}
            submitDisabled={availableComponents.length === 0}
            error={error}
            onSubmit={handleSubmit}
            onClose={onClose}
        >
            {availableComponents.length === 0 ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-700">
                    Every active salary component is already in this
                    structure. Create a new component or reactivate one
                    first.
                </div>
            ) : (
                <Field label="Salary component" required>
                    <select
                        value={salaryComponentId}
                        onChange={(event) =>
                            setSalaryComponentId(event.target.value)
                        }
                        className={inputClass}
                    >
                        <option value="">Select a component</option>

                        {availableComponents.map((component) => (
                            <option
                                key={component.id}
                                value={component.id}
                            >
                                {component.name} ({component.code}) —{' '}
                                {componentTypeLabel(
                                    component.component_type,
                                )}
                            </option>
                        ))}
                    </select>
                </Field>
            )}

            <FormGrid>
                <Field label="Calculation type" required>
                    <select
                        value={calculationType}
                        onChange={(event) =>
                            setCalculationType(
                                Number(event.target.value),
                            )
                        }
                        className={inputClass}
                    >
                        {CALCULATION_TYPE_OPTIONS.map((option) => (
                            <option
                                key={option.value}
                                value={option.value}
                            >
                                {option.label}
                            </option>
                        ))}
                    </select>
                </Field>

                <Field
                    label={isPercentage ? 'Percentage (%)' : 'Amount (₹)'}
                    required
                >
                    <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={value}
                        onChange={(event) =>
                            setValue(event.target.value)
                        }
                        className={inputClass}
                        placeholder={
                            isPercentage ? 'e.g. 40' : 'e.g. 15000.00'
                        }
                    />
                </Field>
            </FormGrid>

            {isPercentage && (
                <Field label="Calculation base" required>
                    <select
                        value={calculationBase}
                        onChange={(event) =>
                            setCalculationBase(
                                Number(event.target.value),
                            )
                        }
                        className={inputClass}
                    >
                        {CALCULATION_BASE_OPTIONS.map((option) => (
                            <option
                                key={option.value}
                                value={option.value}
                            >
                                {option.label}
                            </option>
                        ))}
                    </select>
                </Field>
            )}

            {needsBaseComponent && (
                <Field
                    label="Base component"
                    required
                    hint={
                        baseComponentChoices.length === 0 && (
                            <span className="text-amber-600">
                                Add the base component to the structure
                                first.
                            </span>
                        )
                    }
                >
                    <select
                        value={baseComponentId}
                        onChange={(event) =>
                            setBaseComponentId(event.target.value)
                        }
                        className={inputClass}
                    >
                        <option value="">Select a component</option>

                        {baseComponentChoices.map((entry) => (
                            <option key={entry.id} value={entry.id}>
                                {entry.component?.name} (
                                {entry.component?.code})
                            </option>
                        ))}
                    </select>
                </Field>
            )}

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
                        Inactive rules are skipped when payroll is processed.
                    </span>
                </span>
            </label>
        </FormModal>
    )
}

export default StructureComponentForm
