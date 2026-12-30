import { useState } from 'react'
import ConfirmModal from '../../components/ui/ConfirmModal'

import { removeSalaryStructureComponent } from '../../api/salaryStructures'
import { getApiErrorMessage } from '../../api/errors'

interface StructureComponentDeleteProps {
    structureId: number
    componentId: number
    componentName: string
    onClose: () => void
    onSuccess: () => void
}

function StructureComponentDelete({
    structureId,
    componentId,
    componentName,
    onClose,
    onSuccess,
}: StructureComponentDeleteProps) {
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleRemove = async () => {
        try {
            setLoading(true)
            setError('')

            await removeSalaryStructureComponent(structureId, componentId)

            onSuccess()
        } catch (err: unknown) {
            setError(
                getApiErrorMessage(
                    err,
                    'Unable to remove component from structure.',
                ),
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <ConfirmModal
            title="Remove component?"
            confirmLabel="Remove"
            busyLabel="Removing..."
            busy={loading}
            error={error}
            onConfirm={handleRemove}
            onClose={onClose}
        >
            <strong>{componentName}</strong> will be removed from this salary
            structure.
        </ConfirmModal>
    )
}

export default StructureComponentDelete
