import type { SchedulerForResolve } from '@/lib/scheduler-name'
import type { ContestAward, ContestMetric } from './contest'

/** `GET /operator/:id/profile-stats` (root issue #190, D140 and D143). Missing data is omitted or `null`. */
export interface ProfileStats {
  isOwn: boolean
  calendar: ParticipationCalendarData | null
  participationPlaces: { province: string; count: number }[]
  location: string | null
  records: ProfileRecords
  awards: ContestAward[]
  activity: ActivityItem[]
  goals?: ContestGoal[]
  qsoProvinces?: QsoProvince[]
  pendingQsoCount?: number
}

export interface CalendarDay {
  date: string
  attended: boolean
  nets: { id: string; name: string; attended: boolean }[]
}

export interface ParticipationCalendarData {
  from: string
  to: string
  days: CalendarDay[]
  total: number
  attended: number
  attendedAll: number
  previousAttended: number | null
}

export interface PlanStreak {
  schedulerId: string
  name: string
  current: number | null
  longest: number
  longestFrom: string
  longestTo: string
  plan?: SchedulerForResolve | null
  recent?: { date: string }[]
}

export interface ProfileRecords {
  streaks: PlanStreak[]
  first: { netId: string; name: string; date: string } | null
  topSeries: {
    name: string
    count: number
    lastNetId: string
    lastDate?: string
    plan?: SchedulerForResolve | null
  } | null
  totalParticipations: number
  managedCount: number
  qso?: { entries: number; stations: number }
  farthestQso?: { callSign: string; province: string | null; km: number } | null
}

export type ActivityItem =
  | { type: 'net'; netId: string; netName: string; date: string; position?: number | null }
  | {
      type: 'netCertificate'
      attendeeId: string
      netId: string
      netName: string
      netDate: string
      branchName: string
      certificateTemplateId: string
      position?: number | null
    }
  | { type: 'award'; contestId: string; contestName: string; issuedAt: string }
  | { type: 'qso'; callSign: string; confirmedAt: string; band?: string | null; mode?: string | null }

export interface ContestGoal {
  contestId: string
  name: string
  periodKey: string
  metric: ContestMetric
  score: number
  threshold: number
  endsAt: string
  pendingQsoCount: number
  remainingNetCount: number
}

export interface QsoProvince {
  province: string
  count: number
  confirmed: boolean
  recent: { callSign: string; date: string }[]
}
