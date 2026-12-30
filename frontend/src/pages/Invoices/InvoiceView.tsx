import { useEffect, useState } from 'react'
import {
    CalendarClock,
    CalendarDays,
    FileDown,
    FileText,
    Plus,
    StickyNote,
    X,
} from 'lucide-react'

import {
    getInvoice,
    getInvoicePayments,
    getInvoicePaymentSummary,
    getInvoicePdf,
    getInvoiceErrorMessage,
} from '../../api/invoices'

import type {
    Invoice,
    InvoicePayment,
    InvoicePaymentSummary,
} from '../../types/invoice'

import {
    DetailGrid,
    DetailIcon,
    DetailModal,
    DetailSection,
    DetailText,
    DetailTile,
} from '../../components/ui/DetailModal'
import StatusPill from '../../components/ui/StatusPill'
import { formatDay } from '../../lib/format'
import InvoicePaymentForm from './InvoicePaymentForm'
import { invoiceStatusLabel, invoiceStatusTone } from './invoiceDisplay'
import { useAuth } from '../../auth/AuthContext'

// Used instead of onClose while the payment form is open on top.
const ignoreClose = () => {}

interface InvoiceViewProps {
    invoiceId: number
    onClose: () => void
}

function InvoiceView({
    invoiceId,
    onClose,
}: InvoiceViewProps) {
    const [invoice, setInvoice] =
        useState<Invoice | null>(null)

    const [payments, setPayments] =
        useState<InvoicePayment[]>([])

    const [paymentSummary, setPaymentSummary] =
        useState<InvoicePaymentSummary | null>(null)

    const { hasPermission } = useAuth()
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [showPaymentForm, setShowPaymentForm] = useState(false)

    useEffect(() => {
        const loadInvoice = async () => {
            try {
                setLoading(true)
                setError('')

                const [
                    invoiceData,
                    paymentsData,
                    summaryData,
                ] = await Promise.all([
                    getInvoice(invoiceId),
                    getInvoicePayments(invoiceId),
                    getInvoicePaymentSummary(invoiceId),
                ])

                setInvoice(invoiceData)
                setPayments(paymentsData)
                setPaymentSummary(summaryData)
            } catch (error: unknown) {
                setError(getInvoiceErrorMessage(error, 'Unable to load invoice.'))
            } finally {
                setLoading(false)
            }
        }

        loadInvoice()
    }, [invoiceId])

    const handleDownloadPdf = async () => {
        if (!invoice) {
            return
        }

        try {
            const blob = await getInvoicePdf(invoice.id)

            const url =
                window.URL.createObjectURL(blob)

            const link =
                document.createElement('a')

            link.href = url
            link.download =
                `${invoice.invoice_number}.pdf`

            document.body.appendChild(link)
            link.click()

            link.remove()
            window.URL.revokeObjectURL(url)
        } catch {
            setError(
                'Unable to download invoice PDF.'
            )
        }
    }

    if (loading) {
        return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                <div className="rounded-xl bg-white px-8 py-6 text-sm text-slate-500 shadow-xl">
                    Loading invoice...
                </div>
            </div>
        )
    }

    if (!invoice) {
        return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">

                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-semibold text-slate-900">
                            Invoice
                        </h2>

                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <p className="mt-5 text-sm text-red-600">
                        {error || 'Invoice not found.'}
                    </p>

                </div>
            </div>
        )
    }

    const canAddPayment =
        hasPermission('invoices.payments') &&
        (invoice.status === 2 || invoice.status === 3) &&
        paymentSummary &&
        Number(paymentSummary.remaining_amount) > 0

    return (
        <DetailModal
            size="xl"
            title={invoice.invoice_number}
            subtitle={`${invoice.customer_name} · ${invoice.company_name}`}
            media={<DetailIcon icon={FileText} />}
            pills={
                <StatusPill
                    label={invoiceStatusLabel(invoice.status)}
                    tone={invoiceStatusTone(invoice.status)}
                />
            }
            actions={
                <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                    <FileDown size={15} />
                    PDF
                </button>
            }
            footerNote={`Invoice #${invoice.id}`}
            // While the payment form is open on top, Escape belongs to it.
            onClose={showPaymentForm ? ignoreClose : onClose}
        >

            {error && (
                <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
                    {error}
                </div>
            )}

            {/* Payment summary */}

            {paymentSummary && (
                <DetailSection title="Payment summary">
                    <div className="grid gap-2.5 sm:grid-cols-3">

                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <p className="text-[11px] font-medium text-slate-500">
                                Invoice Total
                            </p>

                            <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900">
                                {paymentSummary.grand_total}
                            </p>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <p className="text-[11px] font-medium text-slate-500">
                                Paid
                            </p>

                            <p className="mt-1 text-lg font-semibold tabular-nums text-emerald-600">
                                {paymentSummary.total_paid}
                            </p>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <p className="text-[11px] font-medium text-slate-500">
                                Remaining
                            </p>

                            <p className="mt-1 text-lg font-semibold tabular-nums text-amber-600">
                                {paymentSummary.remaining_amount}
                            </p>
                        </div>

                    </div>
                </DetailSection>
            )}

            {/* Invoice information */}

            <DetailSection title="Parties">
                <DetailGrid>

                    <div className="rounded-xl border border-slate-200 bg-white p-4">

                        <p className="text-[11px] font-medium text-slate-500">
                            From
                        </p>

                        <p className="mt-1 text-sm font-semibold text-slate-900">
                            {invoice.company_name}
                        </p>

                        {invoice.company_address && (
                            <p className="mt-1 text-sm text-slate-600">
                                {invoice.company_address}
                            </p>
                        )}

                        {invoice.company_state && (
                            <p className="mt-1 text-sm text-slate-600">
                                {invoice.company_state}
                            </p>
                        )}

                        {invoice.company_gstin && (
                            <p className="mt-2 text-sm text-slate-600">
                                GSTIN: {invoice.company_gstin}
                            </p>
                        )}

                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-4">

                        <p className="text-[11px] font-medium text-slate-500">
                            Bill To
                        </p>

                        <p className="mt-1 text-sm font-semibold text-slate-900">
                            {invoice.customer_name}
                        </p>

                        {invoice.customer_company && (
                            <p className="mt-1 text-sm text-slate-600">
                                {invoice.customer_company}
                            </p>
                        )}

                        {invoice.customer_email && (
                            <p className="mt-1 text-sm text-slate-600">
                                {invoice.customer_email}
                            </p>
                        )}

                        {invoice.customer_phone && (
                            <p className="mt-1 text-sm text-slate-600">
                                {invoice.customer_phone}
                            </p>
                        )}

                        {invoice.customer_address && (
                            <p className="mt-2 text-sm text-slate-600">
                                {invoice.customer_address}
                            </p>
                        )}

                        {invoice.customer_gstin && (
                            <p className="mt-2 text-sm text-slate-600">
                                GSTIN: {invoice.customer_gstin}
                            </p>
                        )}

                    </div>

                </DetailGrid>
            </DetailSection>

            {/* Dates */}

            <DetailSection title="Dates">
                <DetailGrid>
                    <DetailTile
                        icon={CalendarDays}
                        label="Invoice Date"
                        value={formatDay(invoice.invoice_date)}
                    />

                    <DetailTile
                        icon={CalendarClock}
                        label="Due Date"
                        value={invoice.due_date ? formatDay(invoice.due_date) : null}
                        keepEmpty
                    />
                </DetailGrid>
            </DetailSection>

            {/* Items and totals */}

            <DetailSection title="Invoice items">
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">

                    <div className="overflow-x-auto">
                        <table className="w-full text-left">

                            <thead>
                                <tr>
                                    <th>Description</th>
                                    <th className="text-right">Qty</th>
                                    <th className="text-right">Unit Price</th>
                                    <th className="text-right">Discount</th>
                                    <th className="text-right">GST</th>
                                    <th className="text-right">Total</th>
                                </tr>
                            </thead>

                            <tbody>

                                {invoice.items.map((item) => (
                                    <tr key={item.id}>

                                        <td>
                                            {item.description}
                                        </td>

                                        <td className="text-right tabular-nums">
                                            {item.quantity}
                                        </td>

                                        <td className="text-right tabular-nums">
                                            {item.unit_price}
                                        </td>

                                        <td className="text-right tabular-nums">
                                            {item.discount}
                                        </td>

                                        <td className="text-right tabular-nums">
                                            {item.gst_rate}%
                                        </td>

                                        <td className="text-right font-semibold tabular-nums text-slate-900">
                                            {item.total}
                                        </td>

                                    </tr>
                                ))}

                            </tbody>

                        </table>
                    </div>

                    <div className="flex justify-end border-t border-slate-200 bg-slate-50/60 px-5 py-4">

                        <div className="w-full max-w-xs space-y-2">

                            <div className="flex justify-between text-sm">
                                <span className="text-slate-500">
                                    Subtotal
                                </span>

                                <span className="font-medium tabular-nums text-slate-900">
                                    {invoice.subtotal}
                                </span>
                            </div>

                            <div className="flex justify-between text-sm">
                                <span className="text-slate-500">
                                    Discount
                                </span>

                                <span className="font-medium tabular-nums text-slate-900">
                                    {invoice.discount}
                                </span>
                            </div>

                            <div className="flex justify-between text-sm">
                                <span className="text-slate-500">
                                    Tax
                                </span>

                                <span className="font-medium tabular-nums text-slate-900">
                                    {invoice.total_tax}
                                </span>
                            </div>

                            <div className="flex items-baseline justify-between border-t border-slate-200 pt-2">

                                <span className="text-sm font-semibold text-slate-900">
                                    Grand Total
                                </span>

                                <span className="text-lg font-bold tabular-nums text-slate-900">
                                    {invoice.grand_total}
                                </span>

                            </div>

                        </div>

                    </div>

                </div>
            </DetailSection>

            {/* Payments */}

            <section>

                <div className="mb-2.5 flex items-center justify-between gap-3">

                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Payment history
                    </h3>

                    {canAddPayment && (
                        <button
                            type="button"
                            onClick={() => setShowPaymentForm(true)}
                            className="flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
                        >
                            <Plus size={15} />
                            Add Payment
                        </button>
                    )}

                </div>

                {payments.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                        No payments recorded.
                    </div>
                ) : (
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">

                        <div className="overflow-x-auto">
                            <table className="w-full text-left">

                                <thead>
                                    <tr>
                                        <th>Date</th>
                                        <th>Method</th>
                                        <th>Reference</th>
                                        <th className="text-right">Amount</th>
                                    </tr>
                                </thead>

                                <tbody>

                                    {payments.map((payment) => (
                                        <tr key={payment.id}>

                                            <td className="whitespace-nowrap">
                                                {formatDay(payment.payment_date)}
                                            </td>

                                            <td>
                                                {payment.payment_method}
                                            </td>

                                            <td>
                                                {payment.transaction_reference || '—'}
                                            </td>

                                            <td className="text-right font-semibold tabular-nums text-slate-900">
                                                {payment.amount}
                                            </td>

                                        </tr>
                                    ))}

                                </tbody>

                            </table>
                        </div>

                    </div>
                )}

            </section>

            {invoice.notes && (
                <DetailSection title="Notes">
                    <DetailText icon={StickyNote}>
                        {invoice.notes}
                    </DetailText>
                </DetailSection>
            )}

            {showPaymentForm && (
                <InvoicePaymentForm
                    invoiceId={invoice.id}
                    onClose={() => setShowPaymentForm(false)}
                    onSuccess={async () => {
                        setShowPaymentForm(false)

                        // The payment is saved at this point; a failed
                        // refresh must not look like a failed payment.
                        try {
                            const [
                                invoiceData,
                                paymentsData,
                                summaryData,
                            ] = await Promise.all([
                                getInvoice(invoice.id),
                                getInvoicePayments(invoice.id),
                                getInvoicePaymentSummary(invoice.id),
                            ])

                            setInvoice(invoiceData)
                            setPayments(paymentsData)
                            setPaymentSummary(summaryData)
                        } catch {
                            setError(
                                'Payment saved, but the invoice could not be refreshed. Close and reopen it to see the latest figures.'
                            )
                        }
                    }}
                />
            )}

        </DetailModal>
    )
}

export default InvoiceView
