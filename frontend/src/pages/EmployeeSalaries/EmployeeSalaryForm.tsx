import { useEffect, useState } from 'react'
import { Wallet } from 'lucide-react'

import { Field, FormGrid, FormModal, inputClass } from '../../components/ui/FormModal'

import { createEmployeeSalary } from '../../api/employeeSalaries'
import { getSalaryStructures } from '../../api/salaryStructures'
import { getUsers } from '../../api/users'
import { getApiErrorMessage } from '../../api/errors'
import {
    SALARY_STATUS,
    SALARY_STATUS_OPTIONS,
    employeeName,
} from '../../lib/payroll'
import type { SalaryStructure } from '../../types/salaryStructure'
import type { User } from '../../types/user'

interface EmployeeSalaryFormProps {
    onClose: () => void
    onSuccess: () => void
}

function EmployeeSalaryForm({
    onClose,
    onSuccess,
}: EmployeeSalaryFormProps) {
    const [users, setUsers] = useState<User[]>([])
    const [structures, setStructures] = useState<SalaryStructure[]>([])

    const [userId, setUserId] = useState('')
    const [structureId, setStructureId] = useState('')
    const [effectiveFrom, setEffectiveFrom] = useState('')
    const [effectiveTo, setEffectiveTo] = useState('')
    const [basicSalary, setBasicSalary] = useState('')
    const [grossSalary, setGrossSalary] = useState('')
    const [status, setStatus] = useState<number>(SALARY_STATUS.ACTIVE)
    const [remarks, setRemarks] = useState('')

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        let active = true

        Promise.all([
            getUsers({ page: 1, page_size: 100 }),
            getSalaryStructures({ page: 1, page_size: 100 }),
        ])
            .then(([userData, structureData]) => {
                if (active) {
                    setUsers(userData.items)
                    setStructures(
                        structureData.items.filter(
                            (structure) => structure.is_active,
                        ),
                    )
                }
            })
            .catch(() => {
                if (active) {
                    setUsers([])
                    setStructures([])
                }
            })

        return () => {
            active = false
        }
    }, [])

    const handleSubmit = async (
        event: React.FormEvent<HTMLFormElement>,
    ) => {
        event.preventDefault()

        setError('')

        if (!userId) {
            setError('Select an employee.')
            return
        }

        if (!structureId) {
            setError('Select a salary structure.')
            return
        }

        if (!effectiveFrom) {
            setError('Effective From is required.')
            return
        }

        if (basicSalary.trim() === '' || Number(basicSalary) < 0) {
            setError('Enter a valid basic salary.')
            return
        }

        if (grossSalary.trim() !== '' && Number(grossSalary) < 0) {
            setError('Gross salary cannot be negative.')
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
            setLoading(true)

            await createEmployeeSalary({
                user_id: Number(userId),
                salary_structure_id: Number(structureId),
                effective_from: effectiveFrom,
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
                    'Unable to assign employee salary.',
                ),
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <FormModal
            icon={Wallet}
            title="Assign Employee Salary"
            subtitle="Link an employee to a salary structure for a period."
            submitLabel="Assign Salary"
            busyLabel="Assigning..."
            busy={loading}
            error={error}
            onSubmit={handleSubmit}
            onClose={onClose}
        >
            <Field label="Employee" required>
                <select
                    value={userId}
                    onChange={(event) =>
                        setUserId(event.target.value)
                    }
                    className={inputClass}
                >
                    <option value="">Select an employee</option>

                    {users.map((user) => (
                        <option key={user.id} value={user.id}>
                            {employeeName(user, user.id)} (
                            {user.email})
                        </option>
                    ))}
                </select>
            </Field>

            <Field label="Salary structure" required>
                <select
                    value={structureId}
                    onChange={(event) =>
                        setStructureId(event.target.value)
                    }
                    className={inputClass}
                >
                    <option value="">Select a structure</option>

                    {structures.map((structure) => (
                        <option
                            key={structure.id}
                            value={structure.id}
                        >
                            {structure.name} ({structure.code})
                        </option>
                    ))}
                </select>
            </Field>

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

                <Field label="Effective to">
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
                        placeholder="e.g. 40000.00"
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
                    placeholder="Optional notes..."
                />
            </Field>
        </FormModal>
    )
}

export default EmployeeSalaryForm
