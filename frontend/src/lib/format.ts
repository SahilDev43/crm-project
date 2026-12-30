// Date helpers shared by tables and detail popups.

export function formatDateTime(value: string) {
  return new Date(value).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

// "5 min ago", "3 h ago", "2 d ago", then a plain date.
export function timeAgo(value: string) {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000)

  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ago`

  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} d ago`

  return formatDate(value)
}

// For date-only strings like "2026-12-30". Parsed as a local day, so the
// date shown never shifts with the viewer's timezone.
export function formatDay(value: string) {
  return formatDate(`${value.slice(0, 10)}T00:00:00`)
}

// Today's date on this device as "YYYY-MM-DD". Use it for date inputs;
// toISOString() gives the UTC day, which is yesterday in the early morning
// east of Greenwich.
export function todayKey() {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')

  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

// The backend rolls the attendance day over at midnight in this zone
// (BUSINESS_TIMEZONE in backend/app/core/timezone.py).
const BUSINESS_TIME_ZONE = 'Asia/Kolkata'

// Today's attendance day as "YYYY-MM-DD", wherever the viewer is.
export function businessDateKey() {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}
