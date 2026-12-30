import { useEffect, useState } from 'react'
import {
    Eye,
    FileText,
    Pencil,
    Trash2,
    FileDown,
    Send,
    XCircle,
    Plus,
} from 'lucide-react'

import {
    getInvoices,
    getInvoicePdf,
    issueInvoice,
    getInvoiceErrorMessage,
} from '../../api/invoices'

import type { Invoice } from '../../types/invoice'
import InvoiceView from './InvoiceView'
import InvoiceCreate from './InvoiceCreate'
import InvoiceEdit from './InvoiceEdit'
import InvoiceDelete from './InvoiceDelete'
import InvoiceCancel from './InvoiceCancel'
import EmptyState from '../../components/ui/EmptyState'
import StatusPill from '../../components/ui/StatusPill'
import { invoiceStatusLabel, invoiceStatusTone } from './invoiceDisplay'
import { formatDay } from '../../lib/format'
import { useAuth } from '../../auth/AuthContext'

function Invoices() {
    const { hasPermission } = useAuth()
    const canCreate = hasPermission('invoices.create')
    const canUpdate = hasPermission('invoices.update')
    const canDelete = hasPermission('invoices.delete')
    const canIssue = hasPermission('invoices.issue')
    const canCancel = hasPermission('invoices.cancel')
    const [invoices, setInvoices] = useState<Invoice[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const [page, setPage] = useState(1)
    const [totalPages, setTotalPages] = useState(1)
    const [ViewInvoiceId, setViewInvoiceId] = useState<number | null>(null)
    const [showCreate, setShowCreate] = useState(false)
    const [editInvoiceId, setEditInvoiceId] = useState<number | null>(null)
    const [deleteInvoiceData, setDeleteInvoiceData] = useState<Invoice | null>(null)
    const [cancelInvoiceData, setCancelInvoiceData] = useState<Invoice | null>(null)

    const loadInvoices = async () => {
        try {
            setLoading(true)
            setError('')

            const response = await getInvoices(page, 20)

            // The last row of the last page was removed: step back a page.
            if (
                response.items.length === 0 &&
                page > 1 &&
                response.total_pages > 0
            ) {
                setPage(response.total_pages)
                return
            }

            setInvoices(response.items)
            setTotalPages(response.total_pages)
        } catch (error: unknown) {
            setError(getInvoiceErrorMessage(error, 'Unable to load invoices.'))
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        // Loading a new server page is the purpose of this effect.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void loadInvoices()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page])

    const handleDownloadPdf = async (
        invoiceId: number,
        invoiceNumber: string
    ) => {
        try {
            const blob = await getInvoicePdf(invoiceId)

            const url = window.URL.createObjectURL(blob)
            const link = document.createElement('a')

            link.href = url
            link.download = `${invoiceNumber}.pdf`

            document.body.appendChild(link)
            link.click()

            link.remove()
            window.URL.revokeObjectURL(url)
        } catch (error) {
            console.error(error)
            setError('Unable to download invoice PDF.')
        }
    }

    const handleIssue = async (invoiceId: number) => {
        if (!window.confirm('Are you sure you want to issue this invoice?')) {
            return
        }

        try {
            await issueInvoice(invoiceId)
            await loadInvoices()
        } catch (error: unknown) {
            setError(getInvoiceErrorMessage(error, 'Unable to issue invoice.'))
        }
    }

    const handleCancel = async () => {
        try {
            setCancelInvoiceData(null)
            await loadInvoices()
        } catch (error: unknown) {
            setError(getInvoiceErrorMessage(error, 'Unable to cancel invoice.'))
        }
    }

    const handleDelete = async () => {
        try {
            setDeleteInvoiceData(null)
            await loadInvoices()
        } catch (error: unknown) {
            setError(getInvoiceErrorMessage(error, 'Unable to refresh invoices.'))
        }
    }

    return (
        <div className="p-6">

            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">
                        Invoices
                    </h1>

                    <p className="mt-1 text-sm text-slate-500">
                        Manage invoices and payments.
                    </p>
                </div>

                {canCreate && (
                  <button
                      type="button"
                      onClick={() => setShowCreate(true)}
                      className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700"
                  >
                      <Plus size={16} />
                      Create Invoice
                  </button>
                )}
            </div>

            {error && (
                <div className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
                    {error}
                </div>
            )}

            <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">

                {loading ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                        Loading invoices...
                    </div>
                ) : invoices.length === 0 ? (
                    <EmptyState
                        icon={FileText}
                        title="No invoices found"
                        hint="Create an invoice for a deal and it will show up here."
                    />
                ) : (
                    <div className="overflow-x-auto">

                        <table className="w-full text-left">

                            <thead>
                                <tr>
                                    <th>Invoice</th>
                                    <th>Customer</th>
                                    <th>Dated</th>
                                    <th className="text-right">Total</th>
                                    <th>Status</th>
                                    <th className="text-right">Actions</th>
                                </tr>
                            </thead>

                            <tbody>

                                {invoices.map((invoice) => (
                                    <tr key={invoice.id}>

                                        <td>
                                            <div className="flex items-center gap-3">
                                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                                                    <FileText size={18} />
                                                </span>

                                                <div className="min-w-0">
                                                    <p className="truncate font-semibold text-slate-900">
                                                        {invoice.invoice_number}
                                                    </p>

                                                    <p className="truncate text-xs text-slate-500">
                                                        {invoice.company_name}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>

                                        <td>
                                            <p className="font-medium text-slate-700">
                                                {invoice.customer_name}
                                            </p>

                                            {invoice.customer_email && (
                                                <p className="mt-0.5 text-xs text-slate-500">
                                                    {invoice.customer_email}
                                                </p>
                                            )}
                                        </td>

                                        <td className="whitespace-nowrap">
                                            <p className="text-slate-700">
                                                {formatDay(invoice.invoice_date)}
                                            </p>

                                            {invoice.due_date && (
                                                <p className="mt-0.5 text-xs text-slate-500">
                                                    Due {formatDay(invoice.due_date)}
                                                </p>
                                            )}
                                        </td>

                                        <td className="whitespace-nowrap text-right font-semibold tabular-nums text-slate-900">
                                            {invoice.grand_total}
                                        </td>

                                        <td>
                                            <StatusPill
                                                label={invoiceStatusLabel(invoice.status)}
                                                tone={invoiceStatusTone(invoice.status)}
                                            />
                                        </td>

                                        <td>

                                            <div className="flex justify-end gap-1">

                                                <button
                                                    type="button"
                                                    title="View"
                                                    onClick={() => setViewInvoiceId(invoice.id)}
                                                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                                >
                                                    <Eye size={16} />
                                                </button>

                                                {invoice.status === 1 && canIssue && (
                                                    <button
                                                        type="button"
                                                        title="Issue"
                                                        onClick={() =>
                                                            handleIssue(invoice.id)
                                                        }
                                                        className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                                                    >
                                                        <Send size={16} />
                                                    </button>
                                                )}

                                                {/* The backend cancels only draft and issued invoices. */}
                                                {(invoice.status === 1 ||
                                                    invoice.status === 2) &&
                                                    canCancel && (
                                                        <button
                                                            type="button"
                                                            title="Cancel"
                                                            onClick={() => setCancelInvoiceData(invoice)}
                                                            className="rounded-lg p-2 text-slate-500 hover:bg-orange-50 hover:text-orange-600"
                                                        >
                                                            <XCircle size={16} />
                                                        </button>
                                                    )}

                                                {invoice.status === 1 && canUpdate && (
                                                    <button
                                                        type="button"
                                                        title="Edit"
                                                        onClick={() => setEditInvoiceId(invoice.id)}
                                                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                                    >
                                                        <Pencil size={16} />
                                                    </button>
                                                )}

                                                <button
                                                    type="button"
                                                    title="Download PDF"
                                                    onClick={() =>
                                                        handleDownloadPdf(
                                                            invoice.id,
                                                            invoice.invoice_number
                                                        )
                                                    }
                                                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                                >
                                                    <FileDown size={16} />
                                                </button>

                                                {/* Only drafts can be deleted. */}
                                                {invoice.status === 1 && canDelete && (
                                                  <button
                                                      type="button"
                                                      title="Delete"
                                                      onClick={() => setDeleteInvoiceData(invoice)}
                                                      className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                                                  >
                                                      <Trash2 size={16} />
                                                  </button>
                                                )}

                                            </div>

                                        </td>

                                    </tr>
                                ))}

                            </tbody>

                        </table>

                    </div>
                )}

            </div>

            {totalPages > 1 && (
                <div className="mt-5 flex items-center justify-between">

                    <button
                        type="button"
                        disabled={page === 1}
                        onClick={() =>
                            setPage((current) => current - 1)
                        }
                        className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        Previous
                    </button>

                    <span className="text-sm text-slate-500">
                        Page {page} of {totalPages}
                    </span>

                    <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() =>
                            setPage((current) => current + 1)
                        }
                        className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        Next
                    </button>

                </div>
            )}

            {ViewInvoiceId !== null && (
                <InvoiceView
                    invoiceId={ViewInvoiceId}
                    onClose={() => {
                        setViewInvoiceId(null)
                        // A payment recorded in the popup changes the status.
                        void loadInvoices()
                    }}
                />
            )}

            {showCreate && (
                <InvoiceCreate
                    onClose={() => setShowCreate(false)}
                    onSuccess={async () => {
                        setShowCreate(false)
                        await loadInvoices()
                    }}
                />
            )}

            {editInvoiceId !== null && (
                (() => {
                    const invoice = invoices.find(
                        (item) => item.id === editInvoiceId
                    )

                    if (!invoice) {
                        return null
                    }

                    return (
                        <InvoiceEdit
                            invoice={invoice}
                            onClose={() => setEditInvoiceId(null)}
                            onSuccess={async () => {
                                setEditInvoiceId(null)
                                await loadInvoices()
                            }}
                        />
                    )
                })()
            )}

            {deleteInvoiceData && (
                <InvoiceDelete
                    invoiceId={deleteInvoiceData.id}
                    invoiceNumber={deleteInvoiceData.invoice_number}
                    onClose={() => setDeleteInvoiceData(null)}
                    onSuccess={handleDelete}
                />
            )}

            {cancelInvoiceData && (
                <InvoiceCancel
                    invoiceId={cancelInvoiceData.id}
                    invoiceNumber={cancelInvoiceData.invoice_number}
                    onClose={() => setCancelInvoiceData(null)}
                    onSuccess={handleCancel}
                />
            )}

        </div>
    )
}

export default Invoices
