/**
 * All stored dates are ISO-8601. Display is Australian: 30 Jul 2026.
 * The clock is injectable so review-cadence behaviour is testable.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export type Clock = () => Date

let clock: Clock = () => new Date()

export function setClock(next: Clock): void {
  clock = next
}

export function now(): Date {
  return clock()
}

export function nowIso(): string {
  return clock().toISOString()
}

export function todayIso(): string {
  return isoDate(clock())
}

export function isoDate(date: Date): string {
  const y = date.getFullYear()
  const m = `${date.getMonth() + 1}`.padStart(2, '0')
  const d = `${date.getDate()}`.padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatDate(iso?: string): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const hh = `${date.getHours()}`.padStart(2, '0')
  const mm = `${date.getMinutes()}`.padStart(2, '0')
  return `${formatDate(iso)}, ${hh}:${mm}`
}

export function addMonths(iso: string, months: number): string {
  const date = new Date(iso)
  const day = date.getDate()
  date.setMonth(date.getMonth() + months)
  // Guard 31 Jan + 1 month rolling into March.
  if (date.getDate() < day) date.setDate(0)
  return isoDate(date)
}

export function addDays(iso: string, days: number): string {
  const date = new Date(iso)
  date.setDate(date.getDate() + days)
  return isoDate(date)
}

export function daysBetween(fromIso: string, toIso: string): number {
  const from = new Date(fromIso).getTime()
  const to = new Date(toIso).getTime()
  return Math.round((to - from) / 86_400_000)
}

/** Negative once the date has passed. */
export function daysUntil(iso: string): number {
  return daysBetween(todayIso(), iso)
}

export function isPast(iso?: string): boolean {
  if (!iso) return false
  return daysUntil(iso) < 0
}

export function relativeDays(iso?: string): string {
  if (!iso) return '—'
  const days = daysUntil(iso)
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days === -1) return 'yesterday'
  if (days > 0) return `in ${days} days`
  return `${Math.abs(days)} days ago`
}

export function monthsSince(iso?: string): number | null {
  if (!iso) return null
  return Math.floor(daysBetween(iso, todayIso()) / 30.44)
}
