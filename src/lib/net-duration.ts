/** "1 sa 25 dk" for a çevrim duration in minutes. */
export function formatNetDuration(minutes: number, t: (key: string) => string): string {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hours > 0) return `${hours} ${t('netDetail.durationHours')} ${mins} ${t('netDetail.durationMinutesShort')}`
  return `${mins} ${t('netDetail.durationMinutesShort')}`
}
