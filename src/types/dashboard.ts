/** API shapes of the home page blocks (root issue #191, D174–D176, and #190 D140, D143, D146, D151, D154). */
import type { ContestMetric } from './contest'

export type TaskType =
  | 'resourceNeed'
  | 'membershipRequests'
  | 'callSignRequests'
  | 'passwordResetRequests'
  | 'feedbackFailed'
  | 'planEnding'
  | 'certificateReady'
  | 'qsoPending'
  | 'missingCallSign'
  | 'missingLocation'
  | 'missingEmergencyContact'

export type TaskGroup = 'leadership' | 'branch' | 'own' | 'setup'

export interface DashboardTask {
  type: TaskType
  group: TaskGroup
  count?: number
  since?: string
  targetId?: string
  name?: string
  callSign?: string
  requestType?: 'registration' | 'renewal' | 'historical'
  date?: string
}

export interface LastNet {
  netId: string
  name: string
  branchId: string
  startedAt: string
  districtCount: number
  firstTimerCount: number
  canManage: boolean
}

export interface NetSummary {
  attendeeCount: number
  durationMinutes: number | null
  previous: { netId: string; date: string; attendeeCount: number; durationMinutes: number | null }[]
  me: null | {
    attended: boolean
    position: number | null
    readability: number | null
    signalStrength: number | null
  }
}

export interface ContestGoal {
  contestId: string
  name: string
  periodKey: string
  metric: ContestMetric
  score: number
  threshold: number
  endsAt: string
}

export interface StreakRecord {
  schedulerId: string
  name: string
  current: number | null
  longest: number
  recent: { netId: string; date: string; attended: boolean }[]
}

export interface ProfileStats {
  calendar: null | {
    attended: number
    attendedAll: number
    total: number
    previousAttended: number | null
  }
  records: {
    streaks: StreakRecord[]
    totalParticipations: number
  }
  goals?: ContestGoal[]
}

export interface InactiveMember {
  operatorId: string
}
