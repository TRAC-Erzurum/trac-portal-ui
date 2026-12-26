/** Computed on the API for every net plan (not stored). */
export type NetSchedulerStatus = 'active' | 'paused' | 'ended'

/** `status` of `GET /net-schedulers` (#187, D93); `current` (default) is active and paused. */
export type NetSchedulerStatusFilter = 'current' | NetSchedulerStatus | 'all'

/** A row of `GET /net-schedulers`, with the fields `SchedulerRow` reads. */
export interface NetSchedulerListItem {
  id: string
  name: string
  startDate: string
  endDate?: string | null
  recurrence: string
  scheduledTime?: string
  status?: NetSchedulerStatus
  branchId: string
  branch?: { name?: string; isHeadquarters?: boolean; isActive?: boolean } | null
  branchCallSign?: { callSign?: string } | null
  callSign?: string | null
  operator?: { callSign?: string; fullName?: string } | null
  certificateTemplateId?: string | null
}
