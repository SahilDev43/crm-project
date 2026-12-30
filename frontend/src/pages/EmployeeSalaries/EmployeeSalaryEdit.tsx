import { useEffect, useState } from 'react'
import { Wallet } from 'lucide-react'

import {
    Field,
    FormContext,
    FormGrid,
    FormModal,
    inputClass,
} from '../../components/ui/FormModal'

import {
    getEmployeeSalary,
    updateEmployeeSalary,
} from '../../api/employeeSalaries'
import { getSalaryStructure } from '../../api/salaryStructures'
import { getUser } from '../../api/users'
import { getApiErrorMessage } from '../../api/errors'
import {
    SALARY_STATUS,
    SALARY_STATUS_OPTIONS,
    employeeName,
} from '../../lib/payroll'

interface EmployeeSalaryEditProps {
    salaryId: number
    onClose: () => void
    onSuccess: () => void
}

function EmployeeSalaryEdit({
    salaryId,
    onClose,
    onSuccess,
}: EmployeeSalaryEditProps) {
    const [employeeLabel, setEmployeeLabel] = useState('')
    const [structureLabel, setStructureLabel] = useState('')

    const [effectiveFrom, setEffectiveFrom] = useState('')
    const [effectiveTo, setEffectiveTo] = useState('')
    const [hadEffectiveTo, setHadEffectiveTo] = useState(false)
    const [basicSalary, setBasicSalary] = useState('')
    const [grossSalary, setGrossSalary] = useState('')
    const [status, setStatus] = useState<number>(SALARY_STATUS.ACTIVE)
    const [remarks, setRemarks] = useState('')

    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        const loadSalary = async () => {
            try {
                setLoading(true)
                setError('')

                const salary = await getEmployeeSalary(salaryId)

                setEffectiveFrom(salary.effective_from)
                setEffectiveTo(salary.effective_to ?? '')
                setHadEffectiveTo(salary.effective_to !== null)
                setBasicSalary(salary.basic_salary)
                setGrossSalary(salary.gross_salary ?? '')
                setStatus(salary.status)
                setRemarks(salary.remarks ?? '')

                const [user, structure] = await Promise.allSettled([
                    getUser(salary.user_id),
                    getSalaryStructure(salary.salary_structure_id),
                ])

                setEmployeeLabel(
                    user.status === 'fulfilled'
                        ? `${employeeName(user.value, salary.user_id)} (${
                              user.value.email
                          })`
                        : `User #${salary.user_id}`,
                )

                setStructureLabel(
                    structure.status === 'fulfilled'
                        ? `${structure.value.name} (${structure.value.code})`
                        : `Structure #${salary.salary_structure_id}`,
                )
            } catch (err: unknown) {
                setError(
                    getApiErrorMessage(
                        err,
                        'Unable to load employee salary.',
                    ),
                )
            } finally {
                setLoading(false)
            }
        }

        void loadSalary()
    }, [salaryId])

    const handleSubmit = async (
        event: React.FormEvent<HTMLFormElement>,
    ) => {
        event.preventDefault()

        setError('')

        if (basicSalary.trim() === '' || Number(basicSalary) < 0) {
            setError('Enter a valid basic salary.')
            return
        }

        if (grossSalary.trim() !== '' && Number(grossSalary) < 0) {
            setError('Gross salary cannot be negative.')
            return
        }

        if (!effectiveFrom) {
            setError('Effective From is required.')
            return
        }

        if (
            effectiveTo &&
            effectiveFrom &&
            effectiveTo < effectiveFrom
        ) {
            setError('Effective To cannot be before Effective From.')
            return
        }

        try {
            setSaving(true)

            await updateEmployeeSalary(salaryId, {
                effective_from: effectiveFrom,
                // A cleared field is sent as null ("remove the value"), not
                // left out of the request.
                effective_to: effectiveTo || null,
                basic_salary: basicSalary.trim(),
                gross_salary: grossSalary.trim() || null,
                status,
                remarks: remarks.trim() || null,
            })

            onSuccess()
        } catch (err: unknown) {
            setError(
                getApiErrorMessage(
                    err,
                    'Unable to update employee salary.',
                ),
            )
        } finally {
            setSaving(false)
        }
    }

    return (
        <FormModal
            icon={Wallet}
            title="Edit Employee Salary"
            subtitle={`Record #${salaryId}`}
            submitLabel="Save Changes"
            busyLabel="Saving..."
            busy={saving}
            loading={loading}
            loadingText="Loading employee salary..."
            error={error}
            onSubmit={handleSubmit}
            onClose={onClose}
        >
            <FormGrid>
                <FormContext label="Employee">{employeeLabel}</FormContext>

                <FormContext label="Salary structure">
                    {structureLabel}
                </FormContext>
            </FormGrid>

            <FormGrid>
                <Field label="Effective from" required>
                    <input
                        type="date"
                        value={effectiveFrom}
                        onChange={(event) =>
                            setEffectiveFrom(event.target.value)
                        }
                        className={inputClass}
                    />
                </Field>

                <Field
                    label="Effective to"
                    hint={
                        hadEffectiveTo &&
                        'This record already has an end date — clearing it here has no effect.'
                    }
                >
                    <input
                        type="date"
                        value={effectiveTo}
                        onChange={(event) =>
                            setEffectiveTo(event.target.value)
                        }
                        className={inputClass}
                    />
                </Field>
            </FormGrid>

            <FormGrid>
                <Field label="Basic salary (₹)" required>
                    <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={basicSalary}
                        onChange={(event) =>
                            setBasicSalary(event.target.value)
                        }
                        className={inputClass}
                    />
                </Field>

                <Field label="Gross salary (₹)">
                    <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={grossSalary}
                        onChange={(event) =>
                            setGrossSalary(event.target.value)
                        }
                        className={inputClass}
                        placeholder="Optional"
                    />
                </Field>
            </FormGrid>

            <Field label="Status">
                <select
                    value={status}
                    onChange={(event) =>
                        setStatus(Number(event.target.value))
                    }
                    className={inputClass}
                >
                    {SALARY_STATUS_OPTIONS.map((option) => (
                        <option
                            key={option.value}
                            value={option.value}
                        >
                            {option.label}
                        </option>
                    ))}
                </select>
            </Field>

            <Field label="Remarks">
                <textarea
                    value={remarks}
                    onChange={(event) =>
                        setRemarks(event.target.value)
                    }
                    rows={2}
                    className={`${inputClass} resize-none`}
                />
            </Field>
        </FormModal>
    )
}

export default EmployeeSalaryEdit
