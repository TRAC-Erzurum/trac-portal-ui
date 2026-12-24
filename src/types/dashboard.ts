/** Response shapes of the `/dashboard/*` endpoints (root issue #191). */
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
