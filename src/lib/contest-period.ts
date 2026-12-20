type Translate = (key: string, named?: Record<string, unknown>) => string

/** Human label for a contest period key ("once", "2026-W51", "2026-12", "2026"). */
export function contestPeriodLabel(key: string, t: Translate, locale: string = 'tr-TR'): string {
  if (key === 'once') return t('contests.recurrenceOneTime')
  const week = /^(\d{4})-W(\d{2})$/.exec(key)
  if (week) return t('contests.periodWeekLabel', { year: week[1], week: Number(week[2]) })
  const month = /^(\d{4})-(\d{2})$/.exec(key)
  if (month) {
    const date = new Date(Date.UTC(Number(month[1]), Number(month[2]) - 1, 1))
    return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date)
  }
  return key
}
