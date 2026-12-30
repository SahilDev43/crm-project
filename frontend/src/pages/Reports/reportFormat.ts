export { formatCount, formatRevenue } from '../Dashboard/dashboardData'

/** Backend decimals arrive as strings to preserve precision; parse for display only. */
export const formatMoney = (value: string | number): string => {
    const numeric = typeof value === 'string' ? Number(value) : value
    if (Number.isNaN(numeric)) {
        return '—'
    }
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
    }).format(numeric)
}

export const formatPercent = (value: number): string => `${value.toFixed(1)}%`

// The attendance report returns working time in seconds.
export const formatSecondsAsHours = (seconds: number): string => {
    const totalMinutes = Math.round(Math.max(seconds, 0) / 60)
    const hours = Math.floor(totalMinutes / 60)
    const mins = totalMinutes % 60
    return `${hours}h ${mins}m`
}
