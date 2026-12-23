import { roleTone } from '@/lib/status-tones'
import { TONE_BADGE_CLASS } from '@/lib/tone'

export type UserRole = 'super_admin' | 'president' | 'admin' | 'member' | 'volunteer' | 'guest'

/** @deprecated Use `<StatusBadge :tone="roleTone(role)">`. Kept until its callers migrate. */
export function getRoleBadgeClass(role?: string): string {
  return TONE_BADGE_CLASS[roleTone(role)]
}

export function getAvatarFallback(text: string, length: number = 2): string {
  return text.slice(0, length).toUpperCase()
}
