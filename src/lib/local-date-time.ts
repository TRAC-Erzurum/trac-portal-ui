/**
 * Local wall-clock values used by date pickers ("YYYY-MM-DD" and "YYYY-MM-DDTHH:mm").
 * The browser time zone applies; the API always receives and returns ISO instants (UTC).
 */

const pad = (n: number): string => String(n).padStart(2, '0')

/** "YYYY-MM-DD" of a Date in the browser time zone. */
export function toLocalDateInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** "YYYY-MM-DDTHH:mm" of a Date in the browser time zone. */
export function toLocalDateTimeInput(date: Date): string {
  return `${toLocalDateInput(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** Local "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm" to a Date, or null when malformed. */
export function parseLocalInput(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(value)
  if (!m) return null
  const [year, month, day, hour, minute] = [m[1], m[2], m[3], m[4] ?? '0', m[5] ?? '0'].map(Number)
  const date = new Date(year, month - 1, day, hour, minute)
  // Reject impossible dates such as 2026-02-31 (Date would roll them over).
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return date
}

/** Local input value to an ISO instant, or null when malformed. */
export function localInputToIso(value: string): string | null {
  const date = parseLocalInput(value)
  return date ? date.toISOString() : null
}
