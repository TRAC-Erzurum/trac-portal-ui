import { useI18n } from 'vue-i18n'
import { toIntlLocale } from '@/lib/formatters'

/** Shown for every empty or invalid value. */
export const EMPTY_VALUE = '—'

export type FormatInput = string | number | Date | null | undefined

export interface FormatOptions {
  /**
   * The value is UTC by definition (contest periods, logbook QSO times): show it in UTC.
   * `dateTime` and `time` then end with a visible " UTC".
   */
  utc?: boolean
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

/** A date-only string ("2026-12-05") is a calendar day, not an instant: it is shown as is, in every time zone. */
function parse(value: FormatInput): { date: Date; dateOnly: boolean } | null {
  if (value == null || value === '') return null
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return null
    const dateOnly = DATE_ONLY.test(trimmed)
    const date = new Date(dateOnly ? `${trimmed}T00:00:00Z` : trimmed)
    return Number.isNaN(date.getTime()) ? null : { date, dateOnly }
  }
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : { date, dateOnly: false }
}

const DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }
const TIME: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }
const LONG_DAY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', weekday: 'long' }
const LONG_DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }
const MONTH_YEAR: Intl.DateTimeFormatOptions = { month: 'long', year: 'numeric' }

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
]

/**
 * Display formatting for dates, times and numbers, bound to the current i18n locale.
 * Timestamps show in the browser's time zone unless `{ utc: true }` is passed.
 * Every formatter returns `EMPTY_VALUE` ("—") for an empty or invalid value.
 */
export function useFormat() {
  const { locale } = useI18n()
  const intlLocale = () => toIntlLocale(locale.value || 'tr')

  function fmt(value: FormatInput, options: Intl.DateTimeFormatOptions, utc: boolean): string | null {
    const parsed = parse(value)
    if (!parsed) return null
    const timeZone = utc || parsed.dateOnly ? 'UTC' : undefined
    return new Intl.DateTimeFormat(intlLocale(), { ...options, timeZone }).format(parsed.date)
  }

  /** Day, short month, year: "5 Ara 2026". */
  function date(value: FormatInput, options: FormatOptions = {}): string {
    return fmt(value, DATE, !!options.utc) ?? EMPTY_VALUE
  }

  /** `HH:mm`, with " UTC" for UTC values. */
  function time(value: FormatInput, options: FormatOptions = {}): string {
    const out = fmt(value, TIME, !!options.utc)
    if (out == null) return EMPTY_VALUE
    return options.utc ? `${out} UTC` : out
  }

  /** `date` plus `HH:mm`: "5 Ara 2026 14:30", with " UTC" for UTC values. */
  function dateTime(value: FormatInput, options: FormatOptions = {}): string {
    const d = fmt(value, DATE, !!options.utc)
    const t = fmt(value, TIME, !!options.utc)
    if (d == null || t == null) return EMPTY_VALUE
    return options.utc ? `${d} ${t} UTC` : `${d} ${t}`
  }

  /** Long month and year: "Aralık 2026". */
  function monthYear(value: FormatInput, options: FormatOptions = {}): string {
    return fmt(value, MONTH_YEAR, !!options.utc) ?? EMPTY_VALUE
  }

  /** Day, long month and weekday: "17 Aralık Perşembe". */
  function longDay(value: FormatInput, options: FormatOptions = {}): string {
    return fmt(value, LONG_DAY, !!options.utc) ?? EMPTY_VALUE
  }

  /** Day, long month, year and weekday: "19 Aralık 2026 Cumartesi". */
  function longDate(value: FormatInput, options: FormatOptions = {}): string {
    return fmt(value, LONG_DATE, !!options.utc) ?? EMPTY_VALUE
  }

  /** Locale number format. */
  function number(value: number | string | null | undefined, options?: Intl.NumberFormatOptions): string {
    if (value == null || value === '') return EMPTY_VALUE
    const num = Number(value)
    if (!Number.isFinite(num)) return EMPTY_VALUE
    return new Intl.NumberFormat(intlLocale(), options).format(num)
  }

  /** Relative to now: "şimdi", "3 saat önce", "dün". */
  function relative(value: FormatInput, now: Date = new Date()): string {
    const parsed = parse(value)
    if (!parsed) return EMPTY_VALUE
    const rtf = new Intl.RelativeTimeFormat(intlLocale(), { numeric: 'auto' })
    const diffSec = Math.round((parsed.date.getTime() - now.getTime()) / 1000)
    const abs = Math.abs(diffSec)
    for (const [unit, seconds] of RELATIVE_UNITS) {
      if (abs >= seconds) return rtf.format(Math.trunc(diffSec / seconds), unit)
    }
    return rtf.format(0, 'second')
  }

  return { date, dateTime, time, monthYear, longDay, longDate, number, relative }
}
