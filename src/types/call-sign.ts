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

/**
 * "TA9AAR · 12 Mar 2019 – 14 Ara 2026"; an open start or end is shown as "…".
 * `formatDate` is `useFormat().date`, which shows a YYYY-MM-DD day without time zone shifts.
 */
export function formatCallSignPeriod(period: CallSignPeriod, formatDate: (date: string) => string): string {
  const from = period.validFrom ? formatDate(period.validFrom) : '…'
  const to = period.validTo ? formatDate(period.validTo) : '…'
  return `${period.callSign} · ${from} – ${to}`
}

/** Newest first by createdAt. */
export function sortRequestsNewestFirst(requests: CallSignRequest[]): CallSignRequest[] {
  return [...requests].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
}
