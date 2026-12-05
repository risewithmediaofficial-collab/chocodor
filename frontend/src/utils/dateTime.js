// Indian Standard Time (IST / Asia/Kolkata) 12-hour date & time formatters

const IST_TIMEZONE = 'Asia/Kolkata'

function toValidDate(value) {
  if (!value && value !== 0) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatISTTime(value, fallback = '—') {
  const date = toValidDate(value)
  if (!date) return fallback
  return date
    .toLocaleTimeString('en-IN', {
      timeZone: IST_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    .toUpperCase()
}

export function formatISTDate(value, fallback = '—') {
  const date = toValidDate(value)
  if (!date) return fallback
  return date.toLocaleDateString('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function formatISTDateTime(value, { includeYear = true, fallback = '—' } = {}) {
  const date = toValidDate(value)
  if (!date) return fallback
  return date
    .toLocaleString('en-IN', {
      timeZone: IST_TIMEZONE,
      day: '2-digit',
      month: 'short',
      ...(includeYear ? { year: 'numeric' } : {}),
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    .replace(/\b(am|pm)\b/g, (m) => m.toUpperCase())
}
