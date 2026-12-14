export interface CallSignPeriod {
  callSign: string
  /** YYYY-MM-DD, null = open start */
  validFrom: string | null
  /** YYYY-MM-DD, null = still active */
  validTo: string | null
}

export type CallSignRequestType = 'renewal' | 'historical' | 'registration'
export type CallSignRequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'

export interface CallSignRequest {
  id: string
  type: CallSignRequestType
  status: CallSignRequestStatus
  callSign: string
  validFrom: string | null
  validTo: string | null
  rejectionReason: string | null
  createdAt: string
  processedAt: string | null
}

export interface CallSignsOverview {
  periods: CallSignPeriod[]
  requests: CallSignRequest[]
}

export interface CallSignPreview {
  recordCount: number
  firstDate: string | null
  lastDate: string | null
  conflict: boolean
}

/** Today's calendar day in Europe/Istanbul, as YYYY-MM-DD. */
export function todayInIstanbul(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

/** YYYY-MM-DD to DD.MM.YYYY without timezone shifts. */
export function formatCallSignDate(date: string | null | undefined): string {
  if (!date) return ''
  const [year, month, day] = date.split('-')
  if (!year || !month || !day) return date
  return `${day}.${month}.${year}`
}

/** "TA9AAR · 12.03.2019 – 14.12.2026"; an open start is shown as "…". */
export function formatCallSignPeriod(period: CallSignPeriod): string {
  const from = formatCallSignDate(period.validFrom) || '…'
  const to = formatCallSignDate(period.validTo) || '…'
  return `${period.callSign} · ${from} – ${to}`
}

/** Newest first by createdAt. */
export function sortRequestsNewestFirst(requests: CallSignRequest[]): CallSignRequest[] {
  return [...requests].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
}
