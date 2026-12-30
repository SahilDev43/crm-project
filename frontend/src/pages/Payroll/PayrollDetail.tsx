import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
    ArrowLeft,
    BadgeCheck,
    CalendarDays,
    Loader2,
    Mail,
    MessageSquare,
    Printer,
    Receipt,
    User,
} from 'lucide-react'

import { getCompany } from '../../api/companies'
import { getPayroll, getPayrollItems } from '../../api/payrolls'
import { getUser } from '../../api/users'
import { getApiErrorMessage } from '../../api/errors'
import { useAuth } from '../../auth/AuthContext'
import {
    COMPONENT_TYPE,
    PAYROLL_STATUS,
    calculationTypeLabel,
    componentTypeLabel,
    employeeName,
    formatCurrency,
    formatDate,
    monthName,
    payrollStatusLabel,
} from '../../lib/payroll'
import type { PayrollDetail as PayrollDetailData, PayrollItem } from '../../types/payroll'
import Avatar from '../../components/ui/Avatar'
import {
    DetailChip,
    DetailSection,
    DetailTile,
} from '../../components/ui/DetailModal'
import EmptyState from '../../components/ui/EmptyState'
import StatusPill from '../../components/ui/StatusPill'
import ComponentTypeIcon from '../SalaryComponents/ComponentTypeIcon'
import PayrollPayModal from './PayrollPayModal'
import PayrollRemarksEdit from './PayrollRemarksEdit'
import { componentTypeTone, payrollStatusTone } from './payrollDisplay'

const PRINT_STYLES = `
@media print {
    aside, header, .no-print { display: none !important; }
    main { overflow: visible !important; }
    body { background: #ffffff !important; }
}
`

function SummaryTile({
    label,
    value,
    emphasis,
}: {
    label: string
    value: string
    emphasis?: boolean
}) {
    return (
        <div
            className={
                emphasis
                    ? 'rounded-xl border border-emerald-200 bg-emerald-50 p-4'
                    : 'rounded-xl border border-slate-200 bg-white p-4'
            }
        >
            <p
                className={
                    emphasis
                        ? 'text-[12px] font-medium text-emerald-700'
                        : 'text-[12px] font-medium text-slate-500'
                }
            >
                {label}
            </p>
            <p
                className={
                    emphasis
                        ? 'mt-1 text-lg font-semibold tabular-nums tracking-tight text-emerald-900'
                        : 'mt-1 text-lg font-semibold tabular-nums tracking-tight text-slate-900'
                }
            >
                {value}
            </p>
        </div>
    )
}

function PayrollDetail() {
    const { payrollId } = useParams<{ payrollId: string }>()
    const navigate = useNavigate()
    const { hasPermission, user } = useAuth()
    const companyId = user?.company_id ?? null

    const canPay = hasPermission('payroll.pay')
    const canUpdate = hasPermission('payroll.update')

    const id = Number(payrollId)

    const [payroll, setPayroll] = useState<PayrollDetailData | null>(null)
    const [items, setItems] = useState<PayrollItem[]>([])
    const [employeeLabel, setEmployeeLabel] = useState('')
    const [companyName, setCompanyName] = useState('')

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const [showPay, setShowPay] = useState(false)
    const [showRemarks, setShowRemarks] = useState(false)

    const load = useCallback(async () => {
        if (!Number.isFinite(id)) {
            setError('Invalid payroll.')
            setLoading(false)
            return
        }

        try {
            setLoading(true)
            setError('')

            const [payrollData, itemData] = await Promise.all([
                getPayroll(id),
                getPayrollItems(id),
            ])

            setPayroll(payrollData)
            setItems(itemData)

            const [userResult, companyResult] = await Promise.allSettled([
                getUser(payrollData.user_id),
                companyId
                    ? getCompany(companyId)
                    : Promise.reject(new Error('no company')),
            ])

            setEmployeeLabel(
                userResult.status === 'fulfilled'
                    ? `${employeeName(userResult.value, payrollData.user_id)} (${
                          userResult.value.email
                      })`
                    : `User #${payrollData.user_id}`,
            )

            setCompanyName(
                companyResult.status === 'fulfilled'
                    ? companyResult.value.name
                    : '',
            )
        } catch (err: unknown) {
            setError(getApiErrorMessage(err, 'Unable to load payroll.'))
        } finally {
            setLoading(false)
        }
    }, [id, companyId])

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void load()
    }, [load])

    if (loading) {
        return (
            <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
                <Loader2 size={16} className="animate-spin" />
                Loading payroll...
            </div>
        )
    }

    if (error || !payroll) {
        return (
            <div className="p-6">
                <button
                    type="button"
                    onClick={() => navigate('/payroll')}
                    className="mb-4 flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
                >
                    <ArrowLeft size={16} />
                    Back to Payroll
                </button>

                <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
                    {error || 'Payroll not found.'}
                </div>
            </div>
        )
    }

    const earnings = items.filter(
        (item) => item.component_type === COMPONENT_TYPE.EARNING,
    )
    const deductions = items.filter(
        (item) => item.component_type === COMPONENT_TYPE.DEDUCTION,
    )
    const isPaid = payroll.status === PAYROLL_STATUS.PAID
    const period = `${monthName(payroll.payroll_month)} ${payroll.payroll_year}`

    // employeeLabel is "Name (email)"; show the two parts separately.
    const emailStart = employeeLabel.lastIndexOf(' (')
    const hasEmail = emailStart > 0 && employeeLabel.endsWith(')')
    const employeeDisplayName = hasEmail
        ? employeeLabel.slice(0, emailStart)
        : employeeLabel
    const employeeEmail = hasEmail
        ? employeeLabel.slice(emailStart + 2, -1)
        : ''

    return (
        <div className="p-6">

            <style>{PRINT_STYLES}</style>

            <div className="no-print flex flex-wrap items-center justify-between gap-3">
                <button
                    type="button"
                    onClick={() => navigate('/payroll')}
                    className="flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
                >
                    <ArrowLeft size={16} />
                    Back to Payroll
                </button>

                <div className="flex items-center gap-2">
                    {canUpdate && (
                        <button
                            type="button"
                            onClick={() => setShowRemarks(true)}
                            className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                        >
                            <MessageSquare size={16} />
                            Edit Remarks
                        </button>
                    )}

                    {canPay && !isPaid && (
                        <button
                            type="button"
                            onClick={() => setShowPay(true)}
                            className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
                        >
                            <BadgeCheck size={16} />
                            Mark as Paid
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700"
                    >
                        <Printer size={16} />
                        Print Payslip
                    </button>
                </div>
            </div>

            {/* Payslip header */}
            <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex items-start gap-4 bg-gradient-to-b from-slate-50 to-white px-6 py-6">
                    <Avatar name={employeeDisplayName} size="lg" />

                    <div className="min-w-0">
                        <h1 className="truncate text-xl font-semibold tracking-tight text-slate-900">
                            {employeeDisplayName}
                        </h1>

                        <p className="mt-0.5 text-sm text-slate-500">
                            {companyName ? `${companyName} · ` : ''}
                            Payslip for {period}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                            <StatusPill
                                label={payrollStatusLabel(payroll.status)}
                                tone={payrollStatusTone(payroll.status)}
                            />
                            <DetailChip>Payroll #{payroll.id}</DetailChip>
                        </div>
                    </div>
                </div>
            </div>

            <div className="mt-6 space-y-6">

                {/* Payroll information */}
                <DetailSection title="Payroll information">
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                        <DetailTile
                            icon={User}
                            label="Employee"
                            value={employeeDisplayName}
                        />
                        <DetailTile
                            icon={Mail}
                            label="Email"
                            value={employeeEmail}
                        />
                        <DetailTile
                            icon={CalendarDays}
                            label="Pay period"
                            value={period}
                        />
                        <DetailTile
                            icon={BadgeCheck}
                            label="Paid date"
                            value={
                                payroll.paid_at
                                    ? formatDate(payroll.paid_at)
                                    : ''
                            }
                            keepEmpty
                        />
                        <div className="sm:col-span-2 lg:col-span-4">
                            <DetailTile
                                icon={MessageSquare}
                                label="Remarks"
                                value={payroll.remarks}
                                keepEmpty
                            />
                        </div>
                    </div>
                </DetailSection>

                {/* Salary summary */}
                <DetailSection title="Salary summary">
                    <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                        <SummaryTile
                            label="Basic Salary"
                            value={formatCurrency(payroll.basic_salary)}
                        />
                        <SummaryTile
                            label="Gross Salary"
                            value={formatCurrency(payroll.gross_salary)}
                        />
                        <SummaryTile
                            label="Total Deductions"
                            value={formatCurrency(payroll.total_deductions)}
                        />
                        <SummaryTile
                            label="Net Salary"
                            value={formatCurrency(payroll.net_salary)}
                            emphasis
                        />
                    </div>
                </DetailSection>

                {/* Earnings / Deductions split */}
                <DetailSection title="Earnings and deductions">
                    <div className="grid items-start gap-4 lg:grid-cols-2">

                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                            <table className="w-full text-left">
                                <thead>
                                    <tr>
                                        <th>Earnings</th>
                                        <th className="text-right">Amount</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    <tr>
                                        <td>
                                            <span className="font-medium text-slate-900">
                                                Basic Salary
                                            </span>
                                        </td>
                                        <td className="whitespace-nowrap text-right tabular-nums">
                                            {formatCurrency(payroll.basic_salary)}
                                        </td>
                                    </tr>

                                    {earnings.map((item) => (
                                        <tr key={item.id}>
                                            <td>
                                                <span className="font-medium text-slate-900">
                                                    {item.component_name}
                                                </span>
                                                <span className="ml-2 text-xs text-slate-500">
                                                    {item.component_code}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap text-right tabular-nums">
                                                {formatCurrency(
                                                    item.calculated_amount,
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>

                                <tfoot>
                                    <tr>
                                        <td className="border-t border-slate-200 bg-slate-50 px-5 py-3 font-semibold text-slate-900">
                                            Gross Salary
                                        </td>
                                        <td className="whitespace-nowrap border-t border-slate-200 bg-slate-50 px-5 py-3 text-right font-semibold tabular-nums text-slate-900">
                                            {formatCurrency(payroll.gross_salary)}
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                            <table className="w-full text-left">
                                <thead>
                                    <tr>
                                        <th>Deductions</th>
                                        <th className="text-right">Amount</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {deductions.length === 0 ? (
                                        <tr>
                                            <td>
                                                <span className="text-slate-400">
                                                    No deductions
                                                </span>
                                            </td>
                                            <td />
                                        </tr>
                                    ) : (
                                        deductions.map((item) => (
                                            <tr key={item.id}>
                                                <td>
                                                    <span className="font-medium text-slate-900">
                                                        {item.component_name}
                                                    </span>
                                                    <span className="ml-2 text-xs text-slate-500">
                                                        {item.component_code}
                                                    </span>
                                                </td>
                                                <td className="whitespace-nowrap text-right tabular-nums">
                                                    {formatCurrency(
                                                        item.calculated_amount,
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>

                                <tfoot>
                                    <tr>
                                        <td className="border-t border-slate-200 bg-slate-50 px-5 py-3 font-semibold text-slate-900">
                                            Total Deductions
                                        </td>
                                        <td className="whitespace-nowrap border-t border-slate-200 bg-slate-50 px-5 py-3 text-right font-semibold tabular-nums text-slate-900">
                                            {formatCurrency(
                                                payroll.total_deductions,
                                            )}
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                    </div>

                    {/* Net salary line */}
                    <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4">
                        <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                            Net Salary
                        </span>
                        <span className="text-xl font-semibold tabular-nums tracking-tight text-emerald-900">
                            {formatCurrency(payroll.net_salary)}
                        </span>
                    </div>
                </DetailSection>

                {/* Full component breakdown */}
                <DetailSection title="Salary components">
                    <p className="-mt-1 mb-3 text-sm text-slate-500">
                        Backend-calculated snapshot for this payroll run.
                    </p>

                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                        {items.length === 0 ? (
                            <EmptyState
                                icon={Receipt}
                                title="This payroll has no component items"
                                hint="Only the basic salary was used for this payroll run."
                            />
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead>
                                        <tr>
                                            <th>Component</th>
                                            <th>Type</th>
                                            <th>Calculation Type</th>
                                            <th className="text-right">
                                                Calculation Value
                                            </th>
                                            <th className="text-right">
                                                Calculated Amount
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {items.map((item) => (
                                            <tr key={item.id}>
                                                <td>
                                                    <div className="flex items-center gap-3">
                                                        <ComponentTypeIcon
                                                            type={
                                                                item.component_type
                                                            }
                                                        />

                                                        <div className="min-w-0">
                                                            <p className="truncate font-semibold text-slate-900">
                                                                {
                                                                    item.component_name
                                                                }
                                                            </p>

                                                            <p className="truncate text-xs text-slate-500">
                                                                {
                                                                    item.component_code
                                                                }
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td>
                                                    <StatusPill
                                                        label={componentTypeLabel(
                                                            item.component_type,
                                                        )}
                                                        tone={componentTypeTone(
                                                            item.component_type,
                                                        )}
                                                    />
                                                </td>
                                                <td>
                                                    {calculationTypeLabel(
                                                        item.calculation_type,
                                                    )}
                                                </td>
                                                <td className="whitespace-nowrap text-right tabular-nums">
                                                    {item.calculation_value}
                                                </td>
                                                <td className="whitespace-nowrap text-right tabular-nums">
                                                    <span className="font-semibold text-slate-900">
                                                        {formatCurrency(
                                                            item.calculated_amount,
                                                        )}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </DetailSection>

            </div>

            {showPay && (
                <PayrollPayModal
                    payrollId={payroll.id}
                    employeeLabel={employeeLabel}
                    period={period}
                    netSalary={payroll.net_salary}
                    onClose={() => setShowPay(false)}
                    onSuccess={() => {
                        setShowPay(false)
                        void load()
                    }}
                />
            )}

            {showRemarks && (
                <PayrollRemarksEdit
                    payrollId={payroll.id}
                    onClose={() => setShowRemarks(false)}
                    onSuccess={() => {
                        setShowRemarks(false)
                        void load()
                    }}
                />
            )}

        </div>
    )
}

export default PayrollDetail
