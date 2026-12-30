import { Puzzle, TrendingDown, TrendingUp } from 'lucide-react'

import { COMPONENT_TYPE } from '../../lib/payroll'

// Icon badge shown beside a salary component's name in tables:
// green for earnings, red for deductions, grey when the type is unknown.
function ComponentTypeIcon({ type }: { type: number | undefined }) {
    if (type === COMPONENT_TYPE.EARNING) {
        return (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <TrendingUp size={18} />
            </span>
        )
    }

    if (type === COMPONENT_TYPE.DEDUCTION) {
        return (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <TrendingDown size={18} />
            </span>
        )
    }

    return (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <Puzzle size={18} />
        </span>
    )
}

export default ComponentTypeIcon
