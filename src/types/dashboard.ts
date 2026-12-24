import type { SchedulerForResolve } from '@/lib/scheduler-name'

/** API shapes of the home page (root issue #191, D167, D170, D174–D176, and #190 D140, D143, D146, D151, D154). */
import type { ContestMetric } from './contest'
import type { ObservationSeverity, ObservationType } from '@/types/disaster'

export type NetState = 'live' | 'today' | 'upcoming'

export interface DashboardChannel {
  kind: 'repeater' | 'simplex' | 'echolink' | 'aprs'
  location: string | null
  frequency: string | null
  offset: string | null
  tone: string | null
  mode: string | null
  echolinkNode: string | null
  latitude: number | null
  longitude: number | null
}

export interface DashboardPlace {
  country: string | null
  city: string
  district: string | null
  count: number
}

export interface FeaturedNet {
  state: NetState
  netId: string | null
  schedulerId: string | null
  branchId: string
  branchName: string
  name: string
  scheduledAt: string | null
  startedAt: string | null
  estimatedDurationMinutes: number | null
  attendeeCount: number | null
  manager: { operatorId: string; callSign: string } | null
  isManager: boolean
  canManage: boolean
  stationCallSign: string | null
  channels: DashboardChannel[]
  me: { position: number; readability: number | null; signalStrength: number | null } | null
  places: DashboardPlace[]
}

export interface UpcomingNet {
  netId: string | null
  schedulerId: string | null
  branchId: string
  name: string
  scheduledAt: string
  state: NetState
}

export interface DashboardOperations {
  serverTime: string
  featured: FeaturedNet | null
  upcoming: UpcomingNet[]
  lastCompleted: { netId: string; name: string; startedAt: string; branchId: string } | null
}

export interface DashboardConfirmation {
  observationId: string
  disasterId: string
  type: ObservationType
  locationLabel: string | null
  severity: ObservationSeverity | null
  eventTime: string
  distanceKm: number
  supportCount: number
  contradictCount: number
}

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
  plan?: SchedulerForResolve | null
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
  plan?: SchedulerForResolve | null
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
