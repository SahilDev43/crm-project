import { useState } from 'react'

import ConfirmModal from '../../components/ui/ConfirmModal'

import { deleteInvoice, getInvoiceErrorMessage } from '../../api/invoices'

interface InvoiceDeleteProps {
    invoiceId: number
    invoiceNumber: string
    onClose: () => void
    onSuccess: () => void | Promise<void>
}

function InvoiceDelete({
    invoiceId,
    invoiceNumber,
    onClose,
    onSuccess,
}: InvoiceDeleteProps) {
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleDelete = async () => {
        try {
            setLoading(true)
            setError('')
            await deleteInvoice(invoiceId)
            await onSuccess()
        } catch (error: unknown) {
            setError(getInvoiceErrorMessage(error, 'Unable to delete invoice.'))
        } finally {
            setLoading(false)
        }
    }

    return (
        <ConfirmModal
            title="Delete invoice?"
            confirmLabel="Delete Invoice"
            busyLabel="Deleting..."
            busy={loading}
            error={error}
            onConfirm={handleDelete}
            onClose={onClose}
        >
            <strong>{invoiceNumber}</strong> will be deleted. This action cannot be undone.
        </ConfirmModal>
    )
}

export default InvoiceDelete
