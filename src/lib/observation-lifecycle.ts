import type { ObservationType } from '@/types/disaster'

// Mirror of the API's lifecycle maps (trac-portal-api src/disaster/constants/observation-lifecycle.ts).
// The API is authoritative; keep these two in sync.

/** Follow-up type -> target types it CLOSES. */
export const CLOSING_TARGETS: Readonly<Partial<Record<ObservationType, readonly ObservationType[]>>> = {
  STRUCTURE_SECURED: ['COLLAPSED_BUILDING', 'DAMAGED_BUILDING'],
  DEBRIS_REMOVED: ['COLLAPSED_BUILDING'],
  ROAD_OPENED: ['ROAD_BLOCKED'],
  SERVICE_RESTORED: ['INFRASTRUCTURE_FAILURE'],
  ASSEMBLY_AREA_CLOSED: ['ASSEMBLY_AREA'],
  MEDICAL_POINT_CLOSED: ['MEDICAL_POINT'],
  SITUATION_RESOLVED: ['OTHER'],
  FIRE_EXTINGUISHED: ['FIRE'],
  GAS_LEAK_RESOLVED: ['GAS_LEAK'],
  POWER_ISOLATED: ['ELECTRICAL_HAZARD'],
  INJURED_EVACUATED: ['INJURED'],
  DECEASED_TRANSFERRED: ['DECEASED'],
  RESCUE_COMPLETED: ['RESCUE_REQUIRED'],
  RESOURCE_FULFILLED: ['RESOURCE_NEED'],
}

/** Follow-up type -> target types it only PROGRESSES (does not close). */
export const PROGRESS_TARGETS: Readonly<Partial<Record<ObservationType, readonly ObservationType[]>>> = {
  DEBRIS_REMOVED: ['ROAD_BLOCKED'],
  RESOURCE_DISPATCHED: ['RESOURCE_NEED'],
  RESOURCE_DELIVERED: ['RESOURCE_NEED'],
}

export type FollowUpRelation = 'CLOSING' | 'PROGRESS' | null

export function getFollowUpRelation(
  followUpType: ObservationType,
  targetType: ObservationType,
): FollowUpRelation {
  if (CLOSING_TARGETS[followUpType]?.includes(targetType)) return 'CLOSING'
  if (PROGRESS_TARGETS[followUpType]?.includes(targetType)) return 'PROGRESS'
  return null
}

export function isFollowUpType(type: ObservationType): boolean {
  return type in CLOSING_TARGETS || type in PROGRESS_TARGETS
}

export function isClosingType(type: ObservationType): boolean {
  return type in CLOSING_TARGETS
}
