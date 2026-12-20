import type { Component } from 'vue'
import { BadgeCheck, Mic, Radio, Users } from 'lucide-vue-next'
import type { ComposerTranslation } from 'vue-i18n'
import type { ContestMetric, ContestRecurrence } from '@/types/contest'

/** Scoring options in display order. Texts: `contests.scoring.<value>.title` and `.rule`. */
export const CONTEST_SCORING_OPTIONS: ReadonlyArray<{ value: ContestMetric; icon: Component }> = [
  { value: 'NET_PARTICIPATION', icon: Radio },
  { value: 'NET_CONTROL', icon: Mic },
  { value: 'CONFIRMED_QSO', icon: BadgeCheck },
  { value: 'UNIQUE_STATIONS', icon: Users },
]

export const CONTEST_RECURRENCES: ReadonlyArray<ContestRecurrence> = ['ONE_TIME', 'WEEKLY', 'MONTHLY', 'YEARLY']

/** Late log window presets in hours: none, 1 day, 3 days, 1 week. */
export const CONTEST_GRACE_PRESETS: ReadonlyArray<number> = [0, 24, 72, 168]
export const CONTEST_DEFAULT_GRACE_HOURS = 72

/** Short label for a late log window: "Yok", "1 gün", "3 gün", "1 hafta" or "{n} saat". */
export function contestGraceLabel(hours: number, t: ComposerTranslation): string {
  if (hours === 0) return t('contests.graceNone')
  if (hours % 168 === 0) return t('contests.graceWeeks', hours / 168)
  if (hours % 24 === 0) return t('contests.graceDays', hours / 24)
  return t('contests.graceHours', hours)
}

export function contestRecurrenceLabel(recurrence: ContestRecurrence, t: ComposerTranslation): string {
  const keys: Record<ContestRecurrence, string> = {
    ONE_TIME: 'contests.recurrenceOneTime',
    WEEKLY: 'contests.recurrenceWeekly',
    MONTHLY: 'contests.recurrenceMonthly',
    YEARLY: 'contests.recurrenceYearly',
  }
  return t(keys[recurrence])
}
