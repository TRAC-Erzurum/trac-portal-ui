export type LogbookEntryStatus = 'UNCONFIRMED' | 'CONFIRMED' | 'NET_VERIFIED' | 'NET_RECORD'
export type LogbookItemKind = 'entry' | 'net'

/** A logbook list item: the operator's own entry, or a çevrim record. */
export interface LogbookItem {
  id: string
  kind: LogbookItemKind
  status: LogbookEntryStatus
  counterpartCallSign: string
  qsoAt: string
  band?: string | null
  mode?: string | null
  submode?: string | null
  frequencyMhz?: number | null
  rstSent?: string | null
  rstRcvd?: string | null
  comment?: string | null
  /** Station call sign stored on the entry (e.g. "/P" from ADIF import). */
  stationCallSign?: string | null
  /** Çevrim records only. */
  netId?: string | null
  netName?: string | null
}

export interface LogbookListResponse {
  data: LogbookItem[]
  total: number
  facets?: import('@/types/facets').Facets
}

/** Manual entry / edit payload (POST and PATCH /api/logbook). */
export interface LogbookEntryPayload {
  stationCallSign?: string | null
  counterpartCallSign: string
  qsoAt: string
  band?: string | null
  frequencyMhz?: number | null
  mode: string
  submode?: string | null
  rstSent?: string | null
  rstRcvd?: string | null
  comment?: string | null
}

/** The saved entry returned by POST/PATCH (its status reflects matching). */
export interface LogbookEntryResult {
  id: string
  status: 'UNCONFIRMED' | 'CONFIRMED' | 'NET_VERIFIED'
}

export interface LogbookImportSkip {
  record: number
  callSign: string
  reason: string
}

export interface LogbookImportResponse {
  imported: number
  confirmed: number
  netVerified: number
  skipped: LogbookImportSkip[]
}
