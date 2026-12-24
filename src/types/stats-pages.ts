/** Response shapes of the statistics endpoints used on çevrim, Logbook, contest and branch pages (#190). */

export interface NetSummarySession {
  netId: string
  date: string
  attendeeCount: number
  durationMinutes: number | null
}

export interface NetSummary {
  attendeeCount: number
  durationMinutes: number | null
  /** Oldest first, max 8, this çevrim last; empty when ad hoc. */
  previous: NetSummarySession[]
  average: number | null
  averageDuration: number | null
  isWeekly: boolean
  me: null | {
    attended: boolean
    position: number | null
    readability: number | null
    signalStrength: number | null
    seriesCount: number | null
  }
}

export interface LogbookSummary {
  thisMonth: number
  lastMonth: number
  pending: number
  provinces: number
  countries: number
  newProvincesThisMonth: string[]
}

export interface ContestProgress {
  score: number
  rank: number | null
  threshold: number | null
  rankCount: number | null
  pendingQsoCount: number
  remaining: {
    netId: string | null
    schedulerId: string | null
    branchId: string
    name: string
    scheduledAt: string
    channel: string | null
  }[]
}

export interface CommunityStats {
  trend: { year: number; month: number; average: number | null }[]
  sameMonthLastYear: number | null
  provinces: { province: string; count: number }[]
  /** `weekday` 1 = Monday. */
  heatmap: { weekday: number; hour: number; netCount: number; average: number }[]
  top: { rank: number; operatorId: string; callSign: string; count: number }[]
  me: { rank: number; callSign: string; count: number } | null
}

export interface InactiveMember {
  operatorId: string
  callSign: string
  fullName: string | null
  lastParticipation: string | null
}
