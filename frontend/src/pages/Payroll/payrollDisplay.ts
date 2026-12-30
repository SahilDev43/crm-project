import type { PillTone } from '../../components/ui/StatusPill'
import {
    COMPONENT_TYPE,
    PAYROLL_STATUS,
    SALARY_STATUS,
} from '../../lib/payroll'

// StatusPill colours for the payroll tabs (payroll, salary components,
// salary structures and employee salaries).

export function payrollStatusTone(status: number): PillTone {
    if (status === PAYROLL_STATUS.PAID) return 'green'
    if (status === PAYROLL_STATUS.PROCESSED) return 'blue'
    if (status === PAYROLL_STATUS.CANCELLED) return 'red'

    return 'slate'
}

export function componentTypeTone(type: number): PillTone {
    if (type === COMPONENT_TYPE.EARNING) return 'green'
    if (type === COMPONENT_TYPE.DEDUCTION) return 'red'

    return 'slate'
}

export function salaryStatusTone(status: number): PillTone {
    return status === SALARY_STATUS.ACTIVE ? 'green' : 'slate'
}

export function activeTone(isActive: boolean): PillTone {
    return isActive ? 'green' : 'slate'
}
