// Every date in the app means a calendar day in Nairobi (East Africa Time, UTC+3, no daylight
// saving). Using one zone everywhere keeps the dashboard, filters, reports and exports in
// agreement, whatever time zone the server or the viewing device is in.

export const TIME_ZONE = 'Africa/Nairobi'
const OFFSET_MS = 3 * 60 * 60 * 1000

type When = string | number | Date

function ms(value: When) {
  return value instanceof Date ? value.getTime() : typeof value === 'number' ? value : Date.parse(value)
}

export function isDay(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + 'T00:00:00Z'))
}

// 'YYYY-MM-DD' of a moment, as the calendar day in Nairobi.
export function dayOf(value: When): string {
  return new Date(ms(value) + OFFSET_MS).toISOString().slice(0, 10)
}

export function todayNairobi(): string {
  return dayOf(Date.now())
}

// 0-23 hour and 0 (Sunday) - 6 (Saturday) weekday of a moment, in Nairobi.
export function hourOf(value: When): number {
  return new Date(ms(value) + OFFSET_MS).getUTCHours()
}
export function weekdayOf(value: When): number {
  return new Date(ms(value) + OFFSET_MS).getUTCDay()
}

// Calendar-day arithmetic on 'YYYY-MM-DD' strings (no time zone involved).
export function addDays(day: string, n: number): string {
  const d = new Date(day + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000)
}
export function weekdayOfDay(day: string): number {
  return new Date(day + 'T00:00:00Z').getUTCDay()
}
export function firstOfMonth(day: string): string {
  return day.slice(0, 8) + '01'
}
export function lastOfPreviousMonth(day: string): string {
  return addDays(firstOfMonth(day), -1)
}

// Exact start and end moments of a Nairobi calendar day.
export function startOfDay(day: string): Date {
  return new Date(day + 'T00:00:00+03:00')
}
export function endOfDay(day: string): Date {
  return new Date(day + 'T23:59:59.999+03:00')
}

// Display helpers (always Nairobi time).
export function fmtDate(value: When, options: Intl.DateTimeFormatOptions = {}, locale = 'en-US') {
  return new Date(ms(value)).toLocaleDateString(locale, { ...options, timeZone: TIME_ZONE })
}
export function fmtDateTime(value: When, options: Intl.DateTimeFormatOptions = {}, locale = 'en-GB') {
  return new Date(ms(value)).toLocaleString(locale, { ...options, timeZone: TIME_ZONE })
}
// Label for a 'YYYY-MM-DD' day, e.g. "Dec 6".
export function dayLabel(day: string, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
  return new Date(day + 'T12:00:00Z').toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })
}

// A response that waited on a tablet (offline) is saved under the moment the guest answered, not the
// moment it was delivered. The value comes from the device's clock, so it is only trusted when it
// is sane: not in the future, and not older than 30 days. Otherwise returns null (use "now").
const MAX_QUEUE_AGE_MS = 30 * 24 * 60 * 60 * 1000
const CLOCK_SKEW_MS = 5 * 60 * 1000

export function sanitizeCapturedAt(value: unknown, now: number = Date.now()): string | null {
  if (typeof value !== 'string') return null
  const t = Date.parse(value)
  if (Number.isNaN(t)) return null
  if (t > now + CLOCK_SKEW_MS) return null
  if (t < now - MAX_QUEUE_AGE_MS) return null
  return new Date(Math.min(t, now)).toISOString()
}
