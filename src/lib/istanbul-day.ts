const ISTANBUL_DAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Istanbul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/**
 * Calendar day (YYYY-MM-DD) of an instant in Europe/Istanbul, matching the API's day boundary
 * (net day, call sign periods). Defaults to now, so `istanbulDay()` is "today".
 * Not for display: use `useFormat()` for that.
 */
export function istanbulDay(value: Date | string | number = new Date()): string {
  return ISTANBUL_DAY.format(value instanceof Date ? value : new Date(value))
}
