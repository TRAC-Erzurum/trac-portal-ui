export type ContestMetric = 'NET_PARTICIPATION' | 'NET_CONTROL' | 'CONFIRMED_QSO' | 'UNIQUE_STATIONS'
export type ContestRecurrence = 'ONE_TIME' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'
export type ContestPeriodStatus = 'UPCOMING' | 'OPEN' | 'GRACE' | 'FINALIZED' | 'CANCELLED'
export type ContestAwardType = 'RANK' | 'THRESHOLD'

export interface ContestOrganizer {
  id: string
  name: string
  isHeadquarters: boolean
}

export interface ContestPeriod {
  key: string
  start: string
  end: string
  finalizesAt: string
  status: ContestPeriodStatus
  finalized?: boolean
}

export interface ContestSummary {
  id: string
  name: string
  metric: ContestMetric
  recurrence: ContestRecurrence
  description?: string | null
  graceHours: number
  rankCount?: number | null
  thresholdValue?: number | null
  startsAt: string
  endsAt?: string | null
  cancelledAt?: string | null
  organizerName: string
  /** Current or last period (API returns them flat). */
  currentPeriodKey?: string | null
  currentPeriodStatus?: ContestPeriodStatus | null
}

export interface ContestDetail {
  id: string
  name: string
  description?: string | null
  metric: ContestMetric
  recurrence: ContestRecurrence
  startsAt: string
  endsAt?: string | null
  graceHours: number
  rankCount?: number | null
  thresholdValue?: number | null
  cancelledAt?: string | null
  branchId?: string
  organizer: ContestOrganizer
  rankCertificateTemplateId?: string | null
  rankCertificateTemplateName?: string | null
  thresholdCertificateTemplateId?: string | null
  thresholdCertificateTemplateName?: string | null
  canManage: boolean
  periods: ContestPeriod[]
}

export interface StandingRow {
  operatorId: string
  callSign: string
  operatorName?: string | null
  score: number
  rank: number
  awards: ContestAwardType[]
}

export interface StandingsResponse {
  status: ContestPeriodStatus
  finalizesAt?: string | null
  standings: StandingRow[]
}

/** Breakdown item as returned by the API (`at` is the çevrim start or the QSO time). */
export interface BreakdownItem {
  kind: 'net' | 'qso'
  counted: boolean
  reason: 'duplicate' | null
  at?: string | null
  netId?: string | null
  netName?: string | null
  stationCallSign?: string | null
  counterpart?: string | null
  band?: string | null
  mode?: string | null
}

export interface ContestAward {
  id: string
  contestId?: string
  /** Flat in the plan; the API may send the contest relation instead. */
  contestName?: string
  contest?: { id: string; name: string } | null
  periodKey: string
  type: ContestAwardType
  rank?: number | null
  score: number
  serial: string
  canDownload?: boolean
}
