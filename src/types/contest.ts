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
  currentPeriod?: { key: string; status: ContestPeriodStatus; start: string; end: string } | null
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
  rankCertificateTemplate?: { id: string; name: string } | null
  thresholdCertificateTemplate?: { id: string; name: string } | null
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

export interface BreakdownNetItem {
  kind: 'net'
  counted: boolean
  reason: 'duplicate' | null
  netId?: string
  netName?: string
  date?: string
  stationCallSign?: string
}

export interface BreakdownQsoItem {
  kind: 'qso'
  counted: boolean
  reason: 'duplicate' | null
  counterpart?: string
  band?: string | null
  mode?: string | null
  time?: string
}

export type BreakdownItem = BreakdownNetItem | BreakdownQsoItem

export interface ContestAward {
  id: string
  contestId?: string
  contestName: string
  periodKey: string
  type: ContestAwardType
  rank?: number | null
  score: number
  serial: string
  canDownload: boolean
}
