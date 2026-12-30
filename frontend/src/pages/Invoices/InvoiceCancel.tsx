import { useState } from 'react'

import ConfirmModal from '../../components/ui/ConfirmModal'

import { cancelInvoice, getInvoiceErrorMessage } from '../../api/invoices'

interface InvoiceCancelProps {
    invoiceId: number
    invoiceNumber: string
    onClose: () => void
    onSuccess: () => void | Promise<void>
}

function InvoiceCancel({
    invoiceId,
    invoiceNumber,
    onClose,
    onSuccess,
}: InvoiceCancelProps) {
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleCancel = async () => {
        try {
            setLoading(true)
            setError('')
            await cancelInvoice(invoiceId)
            await onSuccess()
        } catch (error: unknown) {
            setError(getInvoiceErrorMessage(error, 'Unable to cancel invoice.'))
        } finally {
            setLoading(false)
        }
    }

    return (
        <ConfirmModal
            title="Cancel invoice?"
            confirmLabel="Cancel Invoice"
            busyLabel="Cancelling..."
            cancelLabel="Keep Invoice"
            tone="warning"
            busy={loading}
            error={error}
            onConfirm={handleCancel}
            onClose={onClose}
        >
            <strong>{invoiceNumber}</strong> will be cancelled. This action cannot be undone.
        </ConfirmModal>
    )
}

export default InvoiceCancel
