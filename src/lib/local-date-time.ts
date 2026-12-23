/**
 * Wall-clock values used by date pickers ("YYYY-MM-DD" and "YYYY-MM-DDTHH:mm"), read as UTC:
 * what the user types equals what lists and details show. The API receives and returns ISO instants.
 */

const pad = (n: number): string => String(n).padStart(2, '0')

/** "YYYY-MM-DD" of a Date in UTC. */
export function toUtcDateInput(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
}

/** "YYYY-MM-DDTHH:mm" of a Date in UTC. */
export function toUtcDateTimeInput(date: Date): string {
  return `${toUtcDateInput(date)}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`
}

/** UTC "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm" to a Date, or null when malformed. */
export function parseUtcInput(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(value)
  if (!m) return null
  const [year, month, day, hour, minute] = [m[1], m[2], m[3], m[4] ?? '0', m[5] ?? '0'].map(Number)
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute))
  // Reject impossible dates such as 2026-02-31 (Date would roll them over).
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null
  return date
}

/** UTC input value to an ISO instant, or null when malformed. */
export function utcInputToIso(value: string): string | null {
  const date = parseUtcInput(value)
  return date ? date.toISOString() : null
}
