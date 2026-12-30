import { useState } from 'react'
import ConfirmModal from '../../components/ui/ConfirmModal'

import { deleteSalaryStructure } from '../../api/salaryStructures'
import { getApiErrorMessage } from '../../api/errors'

interface SalaryStructureDeleteProps {
    structureId: number
    structureName: string
    onClose: () => void
    onSuccess: () => void
}

function SalaryStructureDelete({
    structureId,
    structureName,
    onClose,
    onSuccess,
}: SalaryStructureDeleteProps) {
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleDelete = async () => {
        try {
            setLoading(true)
            setError('')

            await deleteSalaryStructure(structureId)

            onSuccess()
        } catch (err: unknown) {
            setError(
                getApiErrorMessage(
                    err,
                    'Unable to delete salary structure.',
                ),
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <ConfirmModal
            title="Delete salary structure?"
            confirmLabel="Delete Structure"
            busyLabel="Deleting..."
            busy={loading}
            error={error}
            onConfirm={handleDelete}
            onClose={onClose}
        >
            <strong>{structureName}</strong> will be deleted. This action
            cannot be undone.
        </ConfirmModal>
    )
}

export default SalaryStructureDelete
