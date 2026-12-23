export type UserRole = 'super_admin' | 'president' | 'admin' | 'member' | 'volunteer' | 'guest'

export function getAvatarFallback(text: string, length: number = 2): string {
  return text.slice(0, length).toUpperCase()
}
