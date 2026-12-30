import { useState } from 'react'
import type { FormEvent } from 'react'
import { CreditCard } from 'lucide-react'

import { Field, FormGrid, FormModal, inputClass } from '../../components/ui/FormModal'

import { addInvoicePayment, getInvoiceErrorMessage } from '../../api/invoices'
import { todayKey } from '../../lib/format'

interface InvoicePaymentFormProps {
    invoiceId: number
    onClose: () => void
    onSuccess: () => void | Promise<void>
}

function InvoicePaymentForm({
    invoiceId,
    onClose,
    onSuccess,
}: InvoicePaymentFormProps) {
    const [paymentDate, setPaymentDate] = useState(
        todayKey()
    )

    const [amount, setAmount] = useState('')
    const [paymentMethod, setPaymentMethod] = useState('')
    const [transactionReference, setTransactionReference] = useState('')
    const [remarks, setRemarks] = useState('')

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleSubmit = async (
        event: FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault()

        setError('')

        if (!paymentDate) {
            setError('Payment date is required.')
            return
        }

        if (!amount || Number(amount) <= 0) {
            setError('Enter a valid payment amount.')
            return
        }

        if (!paymentMethod.trim()) {
            setError('Payment method is required.')
            return
        }

        try {
            setLoading(true)

            await addInvoicePayment(invoiceId, {
                payment_date: paymentDate,
                amount,
                payment_method: paymentMethod.trim(),
                transaction_reference:
                    transactionReference.trim() || null,
                remarks: remarks.trim() || null,
            })
        } catch (error: unknown) {
            setError(getInvoiceErrorMessage(error, 'Unable to add payment.'))
            setLoading(false)
            return
        }

        // The payment is saved.  Whatever the caller does next (closing this
        // form, reloading the invoice) must not be reported as a failed
        // payment, or the user would enter it a second time.
        try {
            await onSuccess()
        } catch {
            onClose()
        } finally {
            setLoading(false)
        }
    }

    return (
        <FormModal
            icon={CreditCard}
            title="Add Payment"
            subtitle="Record a payment for this invoice."
            submitLabel="Add Payment"
            busyLabel="Adding..."
            busy={loading}
            error={error}
            onSubmit={handleSubmit}
            onClose={onClose}
        >
            <FormGrid>
                <Field label="Payment date">
                    <input
                        type="date"
                        value={paymentDate}
                        onChange={(event) =>
                            setPaymentDate(event.target.value)
                        }
                        disabled={loading}
                        className={inputClass}
                    />
                </Field>

                <Field label="Amount">
                    <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={amount}
                        onChange={(event) =>
                            setAmount(event.target.value)
                        }
                        placeholder="Enter payment amount"
                        disabled={loading}
                        className={inputClass}
                    />
                </Field>
            </FormGrid>

            <Field label="Payment method">
                <select
                    value={paymentMethod}
                    onChange={(event) =>
                        setPaymentMethod(event.target.value)
                    }
                    disabled={loading}
                    className={inputClass}
                >
                    <option value="">Select payment method</option>
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="UPI">UPI</option>
                    <option value="Credit Card">Credit Card</option>
                    <option value="Debit Card">Debit Card</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Other">Other</option>
                </select>
            </Field>

            <Field label="Transaction reference">
                <input
                    type="text"
                    value={transactionReference}
                    onChange={(event) =>
                        setTransactionReference(
                            event.target.value
                        )
                    }
                    placeholder="Optional"
                    disabled={loading}
                    className={inputClass}
                />
            </Field>

            <Field label="Remarks">
                <textarea
                    rows={3}
                    value={remarks}
                    onChange={(event) =>
                        setRemarks(event.target.value)
                    }
                    placeholder="Optional remarks"
                    disabled={loading}
                    className={`${inputClass} resize-none`}
                />
            </Field>
        </FormModal>
    )
}

export default InvoicePaymentForm
