import { useState } from 'react'
import { BadgeCheck } from 'lucide-react'

import ConfirmModal from '../../components/ui/ConfirmModal'

import { markPayrollAsPaid } from '../../api/payrolls'
import { getApiErrorMessage } from '../../api/errors'
import { formatCurrency } from '../../lib/payroll'

interface PayrollPayModalProps {
    payrollId: number
    employeeLabel: string
    period: string
    netSalary: string
    onClose: () => void
    onSuccess: () => void
}

function PayrollPayModal({
    payrollId,
    employeeLabel,
    period,
    netSalary,
    onClose,
    onSuccess,
}: PayrollPayModalProps) {
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleConfirm = async () => {
        try {
            setLoading(true)
            setError('')

            await markPayrollAsPaid(payrollId)

            onSuccess()
        } catch (err: unknown) {
            setError(
                getApiErrorMessage(
                    err,
                    'Unable to mark payroll as paid.',
                ),
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <ConfirmModal
            title="Mark payroll as paid?"
            confirmLabel="Mark as Paid"
            busyLabel="Saving..."
            tone="primary"
            icon={BadgeCheck}
            busy={loading}
            error={error}
            onConfirm={handleConfirm}
            onClose={onClose}
        >
            <p>
                This records the payroll as paid. The paid date is set by the
                backend and cannot be undone here.
            </p>

            <dl className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 text-left">
                <div className="flex justify-between gap-3 px-3.5 py-2 text-sm">
                    <dt className="text-slate-500">Employee</dt>
                    <dd className="min-w-0 truncate font-medium text-slate-800">
                        {employeeLabel}
                    </dd>
                </div>
                <div className="flex justify-between gap-3 px-3.5 py-2 text-sm">
                    <dt className="text-slate-500">Period</dt>
                    <dd className="font-medium text-slate-800">
                        {period}
                    </dd>
                </div>
                <div className="flex justify-between gap-3 bg-slate-50 px-3.5 py-2.5 text-sm">
                    <dt className="text-slate-500">Net Salary</dt>
                    <dd className="font-semibold tabular-nums text-slate-900">
                        {formatCurrency(netSalary)}
                    </dd>
                </div>
            </dl>
        </ConfirmModal>
    )
}

export default PayrollPayModal
