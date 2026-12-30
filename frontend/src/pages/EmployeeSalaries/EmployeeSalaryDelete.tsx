import { useState } from 'react'
import ConfirmModal from '../../components/ui/ConfirmModal'

import { deleteEmployeeSalary } from '../../api/employeeSalaries'
import { getApiErrorMessage } from '../../api/errors'

interface EmployeeSalaryDeleteProps {
    salaryId: number
    employeeLabel: string
    onClose: () => void
    onSuccess: () => void
}

function EmployeeSalaryDelete({
    salaryId,
    employeeLabel,
    onClose,
    onSuccess,
}: EmployeeSalaryDeleteProps) {
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleDelete = async () => {
        try {
            setLoading(true)
            setError('')

            await deleteEmployeeSalary(salaryId)

            onSuccess()
        } catch (err: unknown) {
            setError(
                getApiErrorMessage(
                    err,
                    'Unable to delete employee salary.',
                ),
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <ConfirmModal
            title="Delete salary record?"
            confirmLabel="Delete Record"
            busyLabel="Deleting..."
            busy={loading}
            error={error}
            onConfirm={handleDelete}
            onClose={onClose}
        >
            The salary record for <strong>{employeeLabel}</strong> will be
            deleted. This action cannot be undone.
        </ConfirmModal>
    )
}

export default EmployeeSalaryDelete
