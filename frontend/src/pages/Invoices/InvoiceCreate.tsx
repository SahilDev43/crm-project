import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FileText, Plus, Search, Trash2 } from 'lucide-react'

import { Field, FormGrid, FormModal, FormSection, inputClass } from '../../components/ui/FormModal'

import { getDeals, getDealStatuses } from '../../api/deals'
import { createInvoice, getInvoiceErrorMessage } from '../../api/invoices'

import type { Deal } from '../../types/deal'
import type { InvoiceCreate as InvoiceCreateData } from '../../types/invoice'
import { todayKey } from '../../lib/format'
import { useAuth } from '../../auth/AuthContext'

interface InvoiceCreateProps {
    onClose: () => void
    onSuccess: () => void | Promise<void>
}

interface InvoiceItemForm {
    description: string
    quantity: string
    unit_price: string
    discount: string
    gst_rate: string
}

function InvoiceCreate({
    onClose,
    onSuccess,
}: InvoiceCreateProps) {
    const { user } = useAuth()
    const companyId = user?.company_id ?? undefined
    const today = todayKey()

    const [deals, setDeals] = useState<Deal[]>([])
    const [dealId, setDealId] = useState('')

    const [invoiceDate, setInvoiceDate] = useState(today)
    const [dueDate, setDueDate] = useState('')

    const [customerName, setCustomerName] = useState('')
    const [customerCompany, setCustomerCompany] = useState('')
    const [customerEmail, setCustomerEmail] = useState('')
    const [customerPhone, setCustomerPhone] = useState('')

    const [customerAddress, setCustomerAddress] = useState('')
    const [customerState, setCustomerState] = useState('')
    const [customerStateCode, setCustomerStateCode] = useState('')
    const [customerGstin, setCustomerGstin] = useState('')

    const [notes, setNotes] = useState('')

    const [items, setItems] = useState<InvoiceItemForm[]>([
        {
            description: '',
            quantity: '1',
            unit_price: '',
            discount: '0',
            gst_rate: '0',
        },
    ])

    const [loadingDeals, setLoadingDeals] = useState(true)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [dealSearch, setDealSearch] = useState('')
    const [showDealResults, setShowDealResults] = useState(false)
    const [wonStatusId, setWonStatusId] = useState<number | null>(null)
    const [searchingDeals, setSearchingDeals] = useState(false)

    useEffect(() => {
        const loadWonStatus = async () => {
            try {
                setLoadingDeals(true)
                setError('')

                const statuses = await getDealStatuses()

                const wonStatus = statuses.find(
                    (status) =>
                        status.code.toLowerCase() === 'won'
                )

                if (!wonStatus) {
                    setError('Won deal status was not found.')
                    return
                }

                setWonStatusId(wonStatus.id)
            } catch (error: unknown) {
                setError(getInvoiceErrorMessage(error, 'Unable to load deal statuses.'))
            } finally {
                setLoadingDeals(false)
            }
        }

        loadWonStatus()
    }, [])

    useEffect(() => {
        if (wonStatusId === null) {
            return
        }

        const searchWonDeals = async () => {
            try {
                setSearchingDeals(true)

                // An invoice can only be raised for a deal of the user's own
                // company, so do not offer any other.
                const response = await getDeals({
                    company_id: companyId,
                    deal_status_id: wonStatusId,
                    search: dealSearch.trim() || undefined,
                    page: 1,
                    page_size: 10,
                })

                setDeals(response.items)
            } catch (error: unknown) {
                setError(getInvoiceErrorMessage(error, 'Unable to search won deals.'))
            } finally {
                setSearchingDeals(false)
            }
        }

        const timer = window.setTimeout(() => {
            searchWonDeals()
        }, 300)

        return () => window.clearTimeout(timer)
    }, [dealSearch, wonStatusId, companyId])

    const handleDealChange = (deal: Deal) => {
        setDealId(String(deal.id))
        setDealSearch(`${deal.title} — ${deal.client_name}`)
        setShowDealResults(false)

        setCustomerName(deal.client_name || '')
        setCustomerEmail(deal.client_email || '')
        setCustomerPhone(deal.client_phone || '')
    }

    const updateItem = (
        index: number,
        field: keyof InvoiceItemForm,
        value: string
    ) => {
        setItems((currentItems) =>
            currentItems.map((item, itemIndex) =>
                itemIndex === index
                    ? {
                        ...item,
                        [field]: value,
                    }
                    : item
            )
        )
    }

    const addItem = () => {
        setItems((currentItems) => [
            ...currentItems,
            {
                description: '',
                quantity: '1',
                unit_price: '',
                discount: '0',
                gst_rate: '0',
            },
        ])
    }

    const removeItem = (index: number) => {
        if (items.length === 1) {
            return
        }

        setItems((currentItems) =>
            currentItems.filter(
                (_, itemIndex) => itemIndex !== index
            )
        )
    }

    const handleSubmit = async (
        event: FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault()

        setError('')

        if (!dealId) {
            setError('Please select a deal.')
            return
        }

        if (!invoiceDate) {
            setError('Invoice date is required.')
            return
        }

        if (!customerName.trim()) {
            setError('Customer name is required.')
            return
        }

        if (items.length === 0) {
            setError('Add at least one invoice item.')
            return
        }

        for (const item of items) {
            if (!item.description.trim()) {
                setError('Every invoice item needs a description.')
                return
            }

            if (
                !item.unit_price ||
                Number(item.unit_price) < 0
            ) {
                setError('Enter a valid unit price for every item.')
                return
            }

            if (
                !item.quantity ||
                Number(item.quantity) <= 0
            ) {
                setError('Quantity must be greater than zero.')
                return
            }
        }

        const data: InvoiceCreateData = {
            deal_id: Number(dealId),
            invoice_date: invoiceDate,
            due_date: dueDate || null,

            customer_name: customerName.trim(),
            customer_company:
                customerCompany.trim() || null,
            customer_email:
                customerEmail.trim() || null,
            customer_phone:
                customerPhone.trim() || null,

            customer_address:
                customerAddress.trim() || null,
            customer_state:
                customerState.trim() || null,
            customer_state_code:
                customerStateCode.trim() || null,
            customer_gstin:
                customerGstin.trim() || null,

            notes: notes.trim() || null,

            items: items.map((item) => ({
                description: item.description.trim(),
                quantity: Number(item.quantity),
                unit_price: item.unit_price,
                discount: item.discount || '0',
                gst_rate: item.gst_rate || '0',
            })),
        }

        try {
            setLoading(true)

            await createInvoice(data)

            await onSuccess()
        } catch (error: unknown) {
            setError(getInvoiceErrorMessage(error, 'Unable to create invoice.'))
        } finally {
            setLoading(false)
        }
    }

    return (
        <FormModal
            icon={FileText}
            title="Create Invoice"
            subtitle="Create an invoice from an existing deal."
            size="xl"
            submitLabel="Create Invoice"
            busyLabel="Creating..."
            busy={loading}
            submitDisabled={loadingDeals}
            error={error}
            footerNote={
                items.length === 1
                    ? '1 line item'
                    : `${items.length} line items`
            }
            onSubmit={handleSubmit}
            onClose={onClose}
        >
            <FormSection title="Invoice">
                <FormGrid cols={3}>
                    {/* Built by hand, not with Field: the results menu must not sit inside a <label>. */}
                    <div>
                        <label
                            htmlFor="invoice-deal-search"
                            className="mb-1.5 block text-sm font-medium text-slate-700"
                        >
                            Deal
                            <span className="ml-0.5 text-red-500">*</span>
                        </label>

                        <div className="relative">
                            <Search
                                size={16}
                                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                            />

                            <input
                                id="invoice-deal-search"
                                type="text"
                                value={dealSearch}
                                onChange={(event) => {
                                    setDealSearch(event.target.value)
                                    setShowDealResults(true)
                                    setDealId('')
                                }}
                                onFocus={() => setShowDealResults(true)}
                                disabled={loading || loadingDeals}
                                placeholder={
                                    loadingDeals
                                        ? 'Loading...'
                                        : 'Search won deals...'
                                }
                                className={`${inputClass} pl-9`}
                            />

                            {showDealResults && dealSearch.trim() && (
                                <div className="absolute left-0 right-0 top-full z-20 mt-1.5 max-h-72 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                                    {searchingDeals ? (
                                        <div className="px-3 py-2.5 text-sm text-slate-500">
                                            Searching...
                                        </div>
                                    ) : deals.length === 0 ? (
                                        <div className="px-3 py-2.5 text-sm text-slate-500">
                                            No won deals found.
                                        </div>
                                    ) : (
                                        deals.map((deal) => (
                                            <button
                                                key={deal.id}
                                                type="button"
                                                onClick={() =>
                                                    handleDealChange(deal)
                                                }
                                                className="block w-full rounded-md px-3 py-2 text-left hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
                                            >
                                                <div className="flex items-baseline justify-between gap-3">
                                                    <span className="truncate text-sm font-medium text-slate-900">
                                                        {deal.title}
                                                    </span>

                                                    <span className="shrink-0 text-xs text-slate-400">
                                                        Deal #{deal.id}
                                                    </span>
                                                </div>

                                                <div className="mt-0.5 truncate text-xs text-slate-500">
                                                    {deal.client_name}
                                                    {deal.client_email && (
                                                        <> • {deal.client_email}</>
                                                    )}
                                                </div>
                                            </button>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    <Field label="Invoice date" required>
                        <input
                            type="date"
                            value={invoiceDate}
                            onChange={(event) =>
                                setInvoiceDate(event.target.value)
                            }
                            disabled={loading}
                            className={inputClass}
                        />
                    </Field>

                    <Field label="Due date">
                        <input
                            type="date"
                            value={dueDate}
                            onChange={(event) =>
                                setDueDate(event.target.value)
                            }
                            disabled={loading}
                            className={inputClass}
                        />
                    </Field>
                </FormGrid>
            </FormSection>

            <FormSection title="Customer details">
                <FormGrid>
                    <Field label="Customer name" required>
                        <input
                            value={customerName}
                            onChange={(event) =>
                                setCustomerName(event.target.value)
                            }
                            disabled={loading}
                            className={inputClass}
                        />
                    </Field>

                    <Field label="Company">
                        <input
                            value={customerCompany}
                            onChange={(event) =>
                                setCustomerCompany(event.target.value)
                            }
                            disabled={loading}
                            className={inputClass}
                        />
                    </Field>

                    <Field label="Email">
                        <input
                            type="email"
                            value={customerEmail}
                            onChange={(event) =>
                                setCustomerEmail(event.target.value)
                            }
                            disabled={loading}
                            className={inputClass}
                        />
                    </Field>

                    <Field label="Phone">
                        <input
                            value={customerPhone}
                            onChange={(event) =>
                                setCustomerPhone(event.target.value)
                            }
                            disabled={loading}
                            className={inputClass}
                        />
                    </Field>
                </FormGrid>

                <Field label="Address">
                    <textarea
                        rows={2}
                        value={customerAddress}
                        onChange={(event) =>
                            setCustomerAddress(event.target.value)
                        }
                        disabled={loading}
                        className={`${inputClass} resize-none`}
                    />
                </Field>

                <FormGrid cols={3}>
                    <Field label="State">
                        <input
                            value={customerState}
                            onChange={(event) =>
                                setCustomerState(event.target.value)
                            }
                            disabled={loading}
                            className={inputClass}
                        />
                    </Field>

                    <Field label="State code" required hint="Needed to work out GST.">
                        <input
                            required
                            maxLength={10}
                            value={customerStateCode}
                            onChange={(event) =>
                                setCustomerStateCode(event.target.value)
                            }
                            disabled={loading}
                            className={inputClass}
                        />
                    </Field>

                    <Field label="GSTIN">
                        <input
                            value={customerGstin}
                            onChange={(event) =>
                                setCustomerGstin(event.target.value)
                            }
                            disabled={loading}
                            className={`${inputClass} uppercase`}
                        />
                    </Field>
                </FormGrid>
            </FormSection>

            <FormSection
                title="Line items"
                action={
                    <button
                        type="button"
                        onClick={addItem}
                        disabled={loading}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <Plus size={15} />
                        Add Item
                    </button>
                }
            >
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full min-w-[760px]">
                        <thead>
                            <tr>
                                <th className="text-left">Description</th>
                                <th className="w-28 text-left">Quantity</th>
                                <th className="w-44 text-left">Unit price</th>
                                <th className="w-36 text-left">Discount</th>
                                <th className="w-32 text-left">GST %</th>
                                <th className="w-14" />
                            </tr>
                        </thead>

                        <tbody>
                            {items.map((item, index) => (
                                <tr key={index}>
                                    <td>
                                        <input
                                            placeholder="Service description"
                                            value={item.description}
                                            onChange={(event) =>
                                                updateItem(
                                                    index,
                                                    'description',
                                                    event.target.value
                                                )
                                            }
                                            disabled={loading}
                                            aria-label="Description"
                                            className={inputClass}
                                        />
                                    </td>
                                    <td>
                                        <input
                                            type="number"
                                            min="0.01"
                                            step="0.01"
                                            value={item.quantity}
                                            onChange={(event) =>
                                                updateItem(
                                                    index,
                                                    'quantity',
                                                    event.target.value
                                                )
                                            }
                                            disabled={loading}
                                            aria-label="Quantity"
                                            className={inputClass}
                                        />
                                    </td>
                                    <td>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={item.unit_price}
                                            onChange={(event) =>
                                                updateItem(
                                                    index,
                                                    'unit_price',
                                                    event.target.value
                                                )
                                            }
                                            disabled={loading}
                                            aria-label="Unit price"
                                            className={inputClass}
                                        />
                                    </td>
                                    <td>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={item.discount}
                                            onChange={(event) =>
                                                updateItem(
                                                    index,
                                                    'discount',
                                                    event.target.value
                                                )
                                            }
                                            disabled={loading}
                                            aria-label="Discount"
                                            className={inputClass}
                                        />
                                    </td>
                                    <td>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={item.gst_rate}
                                            onChange={(event) =>
                                                updateItem(
                                                    index,
                                                    'gst_rate',
                                                    event.target.value
                                                )
                                            }
                                            disabled={loading}
                                            aria-label="GST %"
                                            className={inputClass}
                                        />
                                    </td>
                                    <td>
                                        {items.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    removeItem(index)
                                                }
                                                disabled={loading}
                                                className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                                                title="Remove item"
                                            >
                                                <Trash2 size={17} />
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </FormSection>

            <Field label="Notes">
                <textarea
                    rows={3}
                    value={notes}
                    onChange={(event) =>
                        setNotes(event.target.value)
                    }
                    disabled={loading}
                    placeholder="Optional notes for the invoice"
                    className={`${inputClass} resize-none`}
                />
            </Field>
        </FormModal>
    )
}

export default InvoiceCreate
