import { useEffect, useState } from 'react'
import { MessageSquare } from 'lucide-react'

import { Field, FormModal, inputClass } from '../../components/ui/FormModal'

import { getPayroll, updatePayroll } from '../../api/payrolls'
import { getApiErrorMessage } from '../../api/errors'

interface PayrollRemarksEditProps {
    payrollId: number
    onClose: () => void
    onSuccess: () => void
}

function PayrollRemarksEdit({
    payrollId,
    onClose,
    onSuccess,
}: PayrollRemarksEditProps) {
    const [remarks, setRemarks] = useState('')

    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    // Saving after a failed load would overwrite remarks we never saw.
    const [loadFailed, setLoadFailed] = useState(false)

    useEffect(() => {
        const loadPayroll = async () => {
            try {
                setLoading(true)
                setError('')
                setLoadFailed(false)

                const payroll = await getPayroll(payrollId)

                setRemarks(payroll.remarks ?? '')
            } catch (err: unknown) {
                setLoadFailed(true)
                setError(
                    getApiErrorMessage(err, 'Unable to load payroll.'),
                )
            } finally {
                setLoading(false)
            }
        }

        void loadPayroll()
    }, [payrollId])

    const handleSubmit = async (
        event: React.FormEvent<HTMLFormElement>,
    ) => {
        event.preventDefault()

        setError('')

        try {
            setSaving(true)

            await updatePayroll(payrollId, {
                remarks: remarks.trim() || null,
            })

            onSuccess()
        } catch (err: unknown) {
            setError(
                getApiErrorMessage(
                    err,
                    'Unable to update payroll remarks.',
                ),
            )
        } finally {
            setSaving(false)
        }
    }

    return (
        <FormModal
            icon={MessageSquare}
            title="Edit Payroll Remarks"
            subtitle="Only remarks can be edited — salary figures are generated data."
            submitLabel="Save Remarks"
            busyLabel="Saving..."
            busy={saving}
            loading={loading}
            loadingText="Loading payroll..."
            submitDisabled={loadFailed}
            error={error}
            onSubmit={handleSubmit}
            onClose={onClose}
        >
            <Field label="Remarks">
                <textarea
                    value={remarks}
                    onChange={(event) =>
                        setRemarks(event.target.value)
                    }
                    rows={4}
                    className={`${inputClass} resize-none`}
                    placeholder="Add a note about this payroll..."
                />
            </Field>
        </FormModal>
    )
}

export default PayrollRemarksEdit
