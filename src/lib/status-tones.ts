import type { Tone } from '@/lib/tone'
import type { UserRole } from '@/lib/ui-helpers'
import type { ContestPeriodStatus } from '@/types/contest'
import type {
  ObservationConfidenceLabel,
  ObservationSeverity,
  ObservationStatus,
} from '@/types/disaster'
import type { FeedbackGithubStatus } from '@/types/feedback'
import type { LogbookEntryStatus } from '@/types/logbook'
import type { MembershipStatus } from '@/types/membership'
import type { NetStatus } from '@/types/net'
import type { NetSchedulerStatus } from '@/types/net-scheduler'
import type { PublicationStatus } from '@/types/publishing'

/**
 * Domain status -> tone. This is the only place that decides which color a status gets;
 * pass the result to `<StatusBadge :tone>` or to the class maps in `tone.ts`.
 */
export const CONTEST_PERIOD_STATUS_TONE: Readonly<Record<ContestPeriodStatus, Tone>> = {
  UPCOMING: 'neutral',
  OPEN: 'success',
  GRACE: 'warning',
  FINALIZED: 'info',
  CANCELLED: 'danger',
}

export const LOGBOOK_ENTRY_STATUS_TONE: Readonly<Record<LogbookEntryStatus, Tone>> = {
  UNCONFIRMED: 'neutral',
  CONFIRMED: 'success',
  NET_VERIFIED: 'success',
  NET_RECORD: 'success',
}

export const PUBLICATION_STATUS_TONE: Readonly<Record<PublicationStatus, Tone>> = {
  PENDING: 'neutral',
  DELIVERED: 'success',
  FAILED: 'danger',
}

export const OBSERVATION_SEVERITY_TONE: Readonly<Record<ObservationSeverity, Tone>> = {
  LOW: 'info',
  MEDIUM: 'warning',
  HIGH: 'high',
  CRITICAL: 'danger',
}

export const OBSERVATION_CONFIDENCE_TONE: Readonly<Record<ObservationConfidenceLabel, Tone>> = {
  LIKELY_TRUE: 'success',
  NEEDS_CONFIRMATION: 'neutral',
  CONFLICTING: 'warning',
  MISLEADING: 'danger',
}

/** An open record shows no badge. */
export const OBSERVATION_STATUS_TONE: Readonly<Record<ObservationStatus, Tone>> = {
  OPEN: 'neutral',
  CLOSED: 'neutral',
  REFUTED: 'danger',
}

export const NET_STATUS_TONE: Readonly<Record<NetStatus, Tone>> = {
  active: 'success',
  pending: 'info',
  completed: 'neutral',
  cancelled: 'warning',
}

/** Net plans. An active plan shows no badge. */
export const NET_SCHEDULER_STATUS_TONE: Readonly<Record<NetSchedulerStatus, Tone>> = {
  active: 'neutral',
  paused: 'warning',
  ended: 'neutral',
}

/** Branch membership requests. */
export const MEMBERSHIP_STATUS_TONE: Readonly<Record<MembershipStatus, Tone>> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
}

export const FEEDBACK_GITHUB_STATUS_TONE: Readonly<Record<FeedbackGithubStatus, Tone>> = {
  pending: 'warning',
  sent: 'primary',
  failed: 'danger',
  skipped: 'neutral',
}

export const ROLE_TONE: Readonly<Record<UserRole, Tone>> = {
  super_admin: 'danger',
  president: 'danger',
  admin: 'danger',
  member: 'info',
  volunteer: 'success',
  guest: 'neutral',
}

/** Tone of a user or branch role. API roles are often typed `string`; unknown ones are neutral. */
export function roleTone(role?: string | null): Tone {
  return role && Object.hasOwn(ROLE_TONE, role) ? ROLE_TONE[role as UserRole] : 'neutral'
}
