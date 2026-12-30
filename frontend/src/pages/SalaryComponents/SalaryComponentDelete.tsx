import { useState } from 'react'
import ConfirmModal from '../../components/ui/ConfirmModal'

import { deleteSalaryComponent } from '../../api/salaryComponents'
import { getApiErrorMessage } from '../../api/errors'

interface SalaryComponentDeleteProps {
    componentId: number
    componentName: string
    onClose: () => void
    onSuccess: () => void
}

function SalaryComponentDelete({
    componentId,
    componentName,
    onClose,
    onSuccess,
}: SalaryComponentDeleteProps) {
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleDelete = async () => {
        try {
            setLoading(true)
            setError('')

            await deleteSalaryComponent(componentId)

            onSuccess()
        } catch (err: unknown) {
            setError(
                getApiErrorMessage(
                    err,
                    'Unable to delete salary component.',
                ),
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <ConfirmModal
            title="Delete salary component?"
            confirmLabel="Delete Component"
            busyLabel="Deleting..."
            busy={loading}
            error={error}
            onConfirm={handleDelete}
            onClose={onClose}
        >
            <strong>{componentName}</strong> will be deleted. This action
            cannot be undone.
        </ConfirmModal>
    )
}

export default SalaryComponentDelete
