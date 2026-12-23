import type { Tone } from '@/lib/tone'
import type { UserRole } from '@/lib/ui-helpers'
import type { ContestPeriodStatus } from '@/types/contest'
import type { ObservationSeverity } from '@/types/disaster'
import type { FeedbackGithubStatus } from '@/types/feedback'
import type { LogbookEntryStatus } from '@/types/logbook'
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
