/** Shapes of `/audit-logs` (root contract, "Audit log"). */
export interface AuditLogActor {
  /** Null when the user has been deleted */
  userId: string | null
  callSign: string | null
  name: string | null
  role: string | null
}

export interface AuditLogRecord {
  id: string
  createdAt: string
  actor: AuditLogActor
  action: string
  method: string
  route: string
  target: Record<string, unknown>
  statusCode: number
  success: boolean
  ip: string | null
  userAgent: string | null
}

export interface AuditLogListResponse {
  items: AuditLogRecord[]
  nextCursor: string | null
}

export interface AuditLogSettings {
  retentionDays: number
}
