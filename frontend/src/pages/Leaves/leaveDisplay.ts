import type { PillTone } from '../../components/ui/StatusPill'
import type { LeaveRequest, LeaveStatus } from '../../api/leaves'

export const LEAVE_TYPES: { value: string, label: string }[] = [
  { value: 'casual', label: 'Casual leave' },
  { value: 'sick', label: 'Sick leave' },
  { value: 'earned', label: 'Earned leave' },
  { value: 'unpaid', label: 'Unpaid leave' },
  { value: 'other', label: 'Other' },
]

export const leaveTypeLabel = (value: string) =>
  LEAVE_TYPES.find((type) => type.value === value)?.label ?? value

export const STATUS_TONES: Record<LeaveStatus, PillTone> = {
  pending: 'amber',
  approved: 'green',
  rejected: 'red',
  cancelled: 'slate',
}

export const statusLabel = (status: LeaveStatus) =>
  status.charAt(0).toUpperCase() + status.slice(1)

const formatDay = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

export const leaveDates = (leave: LeaveRequest) =>
  leave.start_date === leave.end_date
    ? formatDay(leave.start_date)
    : `${formatDay(leave.start_date)} – ${formatDay(leave.end_date)}`

export const leaveLength = (leave: LeaveRequest) => {
  const days = Number(leave.days)

  if (leave.half_day) return 'Half day'

  return `${days} ${days === 1 ? 'day' : 'days'}`
}
