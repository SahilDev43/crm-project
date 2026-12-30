import { useState } from 'react'
import type { FormEvent } from 'react'
import { FileText, Plus, Trash2 } from 'lucide-react'

import { Field, FormContext, FormGrid, FormModal, FormSection, inputClass } from '../../components/ui/FormModal'

import {
    updateInvoice,
    getInvoiceErrorMessage,
} from '../../api/invoices'

import type {
    Invoice,
} from '../../types/invoice'

interface InvoiceEditProps {
    invoice: Invoice
    onClose: () => void
    onSuccess: () => void | Promise<void>
}

interface ItemForm {
    id?: number
    description: string
    quantity: string
    unit_price: string
    discount: string
    gst_rate: string
    isNew?: boolean
}

function InvoiceEdit({
    invoice,
    onClose,
    onSuccess,
}: InvoiceEditProps) {
    const [dueDate, setDueDate] = useState(
        invoice.due_date || ''
    )

    const [customerName, setCustomerName] = useState(
        invoice.customer_name
    )

    const [customerCompany, setCustomerCompany] = useState(
        invoice.customer_company || ''
    )

    const [customerEmail, setCustomerEmail] = useState(
        invoice.customer_email || ''
    )

    const [customerPhone, setCustomerPhone] = useState(
        invoice.customer_phone || ''
    )

    const [customerAddress, setCustomerAddress] = useState(
        invoice.customer_address || ''
    )

    const [customerState, setCustomerState] = useState(
        invoice.customer_state || ''
    )

    const [customerStateCode, setCustomerStateCode] = useState(
        invoice.customer_state_code || ''
    )

    const [customerGstin, setCustomerGstin] = useState(
        invoice.customer_gstin || ''
    )

    const [notes, setNotes] = useState(
        invoice.notes || ''
    )

    const [items, setItems] = useState<ItemForm[]>(
        invoice.items.map((item) => ({
            id: item.id,
            description: item.description,
            quantity: item.quantity,
            unit_price: item.unit_price,
            discount: item.discount,
            gst_rate: item.gst_rate,
        }))
    )

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const updateItem = (
        index: number,
        field: keyof ItemForm,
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
                isNew: true,
            },
        ])
    }

    const removeItem = (index: number) => {
        setItems((currentItems) =>
            currentItems.filter(
                (_, itemIndex) => itemIndex !== index
            )
        )
    }

    const validateItems = () => {
        if (items.length === 0) {
            setError(
                'Invoice must contain at least one item.'
            )
            return false
        }

        for (const item of items) {
            if (!item.description.trim()) {
                setError(
                    'Every invoice item needs a description.'
                )
                return false
            }

            if (
                !item.quantity ||
                Number(item.quantity) <= 0
            ) {
                setError(
                    'Quantity must be greater than zero.'
                )
                return false
            }

            if (
                !item.unit_price ||
                Number(item.unit_price) < 0
            ) {
                setError(
                    'Enter a valid unit price for every item.'
                )
                return false
            }
        }

        return true
    }

    const handleSubmit = async (
        event: FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault()

        setError('')

        if (!customerName.trim()) {
            setError('Customer name is required.')
            return
        }

        if (!validateItems()) {
            return
        }

        try {
            setLoading(true)

            await updateInvoice(invoice.id, {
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
                    ...(item.id ? { id: item.id } : {}),
                        description:
                            item.description.trim(),
                        quantity: Number(item.quantity),
                        unit_price: item.unit_price,
                        discount:
                            item.discount || '0',
                        gst_rate:
                            item.gst_rate || '0',
                })),
            })

            await onSuccess()
        } catch (error: unknown) {
            setError(getInvoiceErrorMessage(error, 'Unable to update invoice.'))
        } finally {
            setLoading(false)
        }
    }

    return (
        <FormModal
            icon={FileText}
            title="Edit Invoice"
            subtitle={invoice.invoice_number}
            size="xl"
            submitLabel="Save Changes"
            busyLabel="Saving..."
            busy={loading}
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
                    <FormContext label="Invoice number">
                        {invoice.invoice_number}
                    </FormContext>

                    <FormContext label="Invoice date">
                        {invoice.invoice_date}
                    </FormContext>

                    <FormContext label="Deal">
                        #{invoice.deal_id}
                    </FormContext>
                </FormGrid>

                <FormGrid cols={3}>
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
                                <tr key={item.id ?? `new-${index}`}>
                                    <td>
                                        <input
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
                                        <button
                                            type="button"
                                            onClick={() =>
                                                removeItem(index)
                                            }
                                            disabled={
                                                loading ||
                                                items.length === 1
                                            }
                                            className="rounded-lg p-2 text-red-500 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                                            title="Remove item"
                                        >
                                            <Trash2 size={17} />
                                        </button>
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
                    className={`${inputClass} resize-none`}
                />
            </Field>
        </FormModal>
    )
}

export default InvoiceEdit
