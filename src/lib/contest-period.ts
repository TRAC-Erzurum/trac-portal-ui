import type { ContestRecurrence } from '@/types/contest'

type Translate = (key: string, named?: Record<string, unknown>) => string
type RecurringRecurrence = Exclude<ContestRecurrence, 'ONE_TIME'>

const DAY_MS = 86400000
const pad = (n: number): string => String(n).padStart(2, '0')

/** Human label for a contest period key ("once", "2026-W51", "2026-12", "2026"). */
/** `monthLabel` formats a month in UTC, e.g. `(d) => useFormat().monthYear(d, { utc: true })`. */
export function contestPeriodLabel(key: string, t: Translate, monthLabel: (date: Date) => string): string {
  if (key === 'once') return t('contests.recurrenceOneTime')
  const week = /^(\d{4})-W(\d{2})$/.exec(key)
  if (week) return t('contests.periodWeekLabel', { year: week[1], week: Number(week[2]) })
  const month = /^(\d{4})-(\d{2})$/.exec(key)
  if (month) {
    const date = new Date(Date.UTC(Number(month[1]), Number(month[2]) - 1, 1))
    return monthLabel(date)
  }
  return key
}

/*
 * Recurring periods follow the API (contest-periods.ts): weeks start on Monday 00:00 UTC,
 * months and years on the 1st at 00:00 UTC. The UI shows these instants in UTC (D45).
 * Form values identify a period: WEEKLY "YYYY-MM-DD" (any day of the week), MONTHLY "YYYY-MM",
 * YEARLY "YYYY".
 */

/** Period key the API uses for the period starting at `start` ("2026-W51", "2026-12", "2026"). */
export function periodKeyFor(recurrence: RecurringRecurrence, start: Date): string {
  if (recurrence === 'MONTHLY') return `${start.getUTCFullYear()}-${pad(start.getUTCMonth() + 1)}`
  if (recurrence === 'YEARLY') return String(start.getUTCFullYear())
  // ISO week: the week belongs to the year of its Thursday.
  const thursday = new Date(start.getTime() + 3 * DAY_MS)
  const yearStart = Date.UTC(thursday.getUTCFullYear(), 0, 1)
  const week = Math.floor((thursday.getTime() - yearStart) / DAY_MS / 7) + 1
  return `${thursday.getUTCFullYear()}-W${pad(week)}`
}

/** Monday 00:00 UTC of the ISO week that contains the calendar day "YYYY-MM-DD". */
function weekStartOfDay(day: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!m) return null
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  const weekday = date.getUTCDay() || 7
  return new Date(date.getTime() - (weekday - 1) * DAY_MS)
}

export function nextPeriodStart(recurrence: RecurringRecurrence, start: Date): Date {
  if (recurrence === 'WEEKLY') return new Date(start.getTime() + 7 * DAY_MS)
  if (recurrence === 'MONTHLY') return new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1))
  return new Date(Date.UTC(start.getUTCFullYear() + 1, 0, 1))
}

/** Start of the period that contains the instant `date`. */
export function periodStartContaining(recurrence: RecurringRecurrence, date: Date): Date {
  if (recurrence === 'WEEKLY') {
    const day = `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
    return weekStartOfDay(day) as Date
  }
  if (recurrence === 'MONTHLY') return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1))
  return new Date(Date.UTC(date.getUTCFullYear(), 0, 1))
}

/** The first period that has not started yet at `now`. */
export function firstUpcomingPeriodStart(recurrence: RecurringRecurrence, now: Date = new Date()): Date {
  const start = periodStartContaining(recurrence, now)
  return start.getTime() >= now.getTime() ? start : nextPeriodStart(recurrence, start)
}

/** Form value of the period that starts at `start`. */
export function periodStartToValue(recurrence: RecurringRecurrence, start: Date): string {
  if (recurrence === 'WEEKLY') return `${start.getUTCFullYear()}-${pad(start.getUTCMonth() + 1)}-${pad(start.getUTCDate())}`
  if (recurrence === 'MONTHLY') return `${start.getUTCFullYear()}-${pad(start.getUTCMonth() + 1)}`
  return String(start.getUTCFullYear())
}

/** Start instant of the period a form value names, or null when malformed. */
export function periodValueToStart(recurrence: RecurringRecurrence, value: string): Date | null {
  if (recurrence === 'WEEKLY') return weekStartOfDay(value)
  if (recurrence === 'MONTHLY') {
    const m = /^(\d{4})-(\d{2})$/.exec(value)
    return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)) : null
  }
  return /^\d{4}$/.test(value) ? new Date(Date.UTC(Number(value), 0, 1)) : null
}
