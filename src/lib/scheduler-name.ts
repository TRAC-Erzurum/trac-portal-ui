/**
 * Resolve scheduler name template and compute next occurrence date for display.
 * Mirrors backend NetSchedulerService logic (resolveNameTemplate, dateFallsInRecurrence).
 */

import { istanbulDay } from './istanbul-day'

export interface SchedulerForResolve {
  name: string
  startDate: string
  endDate?: string | null
  recurrence: string
  scheduledTime?: string | null
  branch?: { name?: string } | null
  branchCallSign?: { callSign?: string } | null
  callSign?: string | null
  operator?: { callSign?: string; fullName?: string } | null
}

function getLastDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

/** Whether this scheduler should produce a net on dateStr (YYYY-MM-DD). */
export function dateFallsInRecurrence(
  scheduler: SchedulerForResolve,
  dateStr: string,
): boolean {
  const parts = dateStr.split('-').map(Number)
  const y = parts[0] ?? 0
  const m = parts[1] ?? 1
  const d = parts[2] ?? 1
  const start = scheduler.startDate
  if (dateStr < start) return false
  if (scheduler.endDate != null && dateStr > scheduler.endDate) return false

  switch (scheduler.recurrence) {
    case 'one_time':
      return dateStr === start
    case 'daily':
      return true
    case 'weekly': {
      const startDate = new Date(start + 'T12:00:00Z')
      const checkDate = new Date(dateStr + 'T12:00:00Z')
      return startDate.getDay() === checkDate.getDay()
    }
    case 'monthly': {
      const startDay = new Date(start + 'T12:00:00Z').getDate()
      const lastDay = getLastDayOfMonth(y, m)
      const targetDay = Math.min(startDay, lastDay)
      return d === targetDay
    }
    default:
      return false
  }
}

/** Shifts a YYYY-MM-DD date by a number of days (UTC arithmetic, no DST drift). */
export function shiftDateStr(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** First occurrence date (YYYY-MM-DD) on or after afterDateStr. */
export function getNextOccurrenceDate(
  scheduler: SchedulerForResolve,
  afterDateStr?: string,
): string | null {
  const after = afterDateStr ?? istanbulDay()
  const current = new Date(after + 'T12:00:00Z')
  const maxIter = 400
  for (let i = 0; i < maxIter; i++) {
    const y = current.getFullYear()
    const m = String(current.getMonth() + 1).padStart(2, '0')
    const d = String(current.getDate()).padStart(2, '0')
    const dateStr = `${y}-${m}-${d}`
    if (dateFallsInRecurrence(scheduler, dateStr)) return dateStr
    current.setDate(current.getDate() + 1)
  }
  return null
}

/**
 * Last occurrence date (YYYY-MM-DD) up to min(endDate, today), searching back to startDate.
 * Used for display when the plan has no future occurrence. Falls back to startDate.
 */
export function getLastOccurrenceDate(
  scheduler: SchedulerForResolve,
  todayStr: string = istanbulDay(),
): string {
  const upper =
    scheduler.endDate != null && scheduler.endDate < todayStr
      ? scheduler.endDate
      : todayStr
  let current = upper
  const maxIter = 400
  for (let i = 0; i < maxIter; i++) {
    if (current < scheduler.startDate) break
    if (dateFallsInRecurrence(scheduler, current)) return current
    current = shiftDateStr(current, -1)
  }
  return scheduler.startDate
}

const MONTH_NAMES = {
  tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
}
const DAY_NAMES = {
  tr: ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
}

/**
 * Name template date tokens ({{day}}, {{month}}, {{year}}, {{day_of_week}}) for a calendar day (YYYY-MM-DD).
 * Uses the same month and day names as the API's resolveNameTemplate, so previews match the created net's name.
 */
export function nameTemplateDateParts(
  dateStr: string,
  locale: string = 'tr',
): { day: string; month: string; year: string; dayOfWeek: string } {
  const parts = dateStr.split('-').map(Number)
  const y = parts[0] ?? 0
  const m = parts[1] ?? 1
  const d = parts[2] ?? 1
  const lang = locale === 'en' ? 'en' : 'tr'
  return {
    day: String(d).padStart(2, '0'),
    month: MONTH_NAMES[lang][m - 1] ?? '',
    year: String(y),
    dayOfWeek: DAY_NAMES[lang][new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? '',
  }
}

/** Resolve name template with placeholders for the given date. */
export function resolveSchedulerName(
  scheduler: SchedulerForResolve,
  dateStr: string,
  locale: string = 'tr',
): string {
  const parts = nameTemplateDateParts(dateStr, locale)
  const branchName = scheduler.branch?.name ?? ''
  const branchCallsign =
    scheduler.callSign ?? scheduler.branchCallSign?.callSign ?? ''
  const operatorCallsign = scheduler.operator?.callSign ?? ''
  const operatorName = scheduler.operator?.fullName ?? ''
  const time =
    scheduler.scheduledTime?.slice(0, 5) ?? '20:00'
  const map: Record<string, string> = {
    '{{branch_name}}': branchName,
    '{{branch_callsign}}': branchCallsign,
    '{{day}}': parts.day,
    '{{month}}': parts.month,
    '{{year}}': parts.year,
    '{{day_of_week}}': parts.dayOfWeek,
    '{{time}}': time,
    '{{operator_callsign}}': operatorCallsign,
    '{{operator_name}}': operatorName,
  }

  let out = scheduler.name
  for (const [key, value] of Object.entries(map)) {
    out = out.split(key).join(value)
  }
  return (
    out.replace(/\{\{[^}]+\}\}/g, '').trim() ||
    scheduler.name.replace(/\{\{[^}]+\}\}/g, '').trim()
  )
}

/** Display name of a plan-based record: the plan's name template resolved for the record's date. */
export function planDisplayName(
  item: { name: string; plan?: SchedulerForResolve | null },
  dateStr: string | undefined,
  locale: string,
): string {
  if (!item.plan || !dateStr) return item.name
  return resolveSchedulerName(item.plan, dateStr, locale === 'tr' ? 'tr' : 'en')
}
