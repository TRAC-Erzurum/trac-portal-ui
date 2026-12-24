<script setup lang="ts">
import { computed, type Component } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Calendar, ChevronRight } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import SectionHeader from '@/components/shared/SectionHeader.vue'
import CardRow from './CardRow.vue'
import { useFormat } from '@/composables/useFormat'
import { planDisplayName } from '@/lib/scheduler-name'
import type { ProfileRecords } from '@/types/profile-stats'

const props = defineProps<{
  records: ProfileRecords
  isOwn: boolean
  canOpenNets: boolean
  hasCalendar: boolean
}>()

const emit = defineEmits<{ showCalendar: [] }>()

const { t, locale } = useI18n()
const { date } = useFormat()

interface Row {
  key: string
  label: string
  value: string
  button?: { label: string; to?: RouteLocationRaw; icon?: Component }
}

const rows = computed<Row[]>(() => {
  const r = props.records
  const own = props.isOwn
  const out: Row[] = []
  const netButton = (label: string, netId: string) =>
    own && props.canOpenNets ? { label: t(label), to: `/nets/${netId}` } : undefined

  const streakName = (streak: ProfileRecords['streaks'][number]) =>
    planDisplayName(streak, streak.recent?.at(-1)?.date, locale.value)

  const running = r.streaks
    .filter((streak) => (streak.current ?? 0) >= 2)
    .sort((a, b) => b.current! - a.current! || b.longest - a.longest || a.name.localeCompare(b.name, 'tr'))[0]
  if (running) {
    out.push({
      key: 'streak',
      label: t('stats.records.streak'),
      value: t('stats.records.streakValue', { name: streakName(running), n: running.current! }),
      button: own && props.hasCalendar ? { label: t('stats.records.calendar'), icon: Calendar } : undefined,
    })
  }
  for (const streak of r.streaks) {
    out.push({
      key: `longest-${streak.schedulerId}`,
      label: t('stats.records.longest', { name: streakName(streak) }),
      value: t('stats.records.longestValue', {
        n: streak.longest,
        range: `${date(streak.longestFrom)} – ${date(streak.longestTo)}`,
      }),
    })
  }
  if (r.topSeries) {
    out.push({
      key: 'top',
      label: t(own ? 'stats.records.topOwn' : 'stats.records.topOther'),
      value: t('stats.records.times', { name: planDisplayName(r.topSeries, r.topSeries.lastDate, locale.value), n: r.topSeries.count }),
      button: netButton('stats.records.lastNet', r.topSeries.lastNetId),
    })
  }
  if (r.first) {
    out.push({
      key: 'first',
      label: t(own ? 'stats.records.firstOwn' : 'stats.records.firstOther'),
      value: t('stats.records.firstValue', { date: date(r.first.date), n: r.totalParticipations }),
      button: netButton('stats.openNet', r.first.netId),
    })
  }
  if (own) {
    if (r.qso && r.qso.entries > 0) {
      out.push({
        key: 'qso',
        label: t('stats.records.qso'),
        value: t('stats.records.qsoValue', { entries: r.qso.entries, stations: r.qso.stations }),
        button: { label: t('stats.records.logbook'), to: '/logbook' },
      })
    }
    if (r.farthestQso) {
      const { callSign, province, km } = r.farthestQso
      out.push({
        key: 'farthest',
        label: t('stats.records.farthest'),
        value: [callSign, province, `${Math.round(km)} km`].filter(Boolean).join(' · '),
        button: { label: t('stats.records.openEntry'), to: { path: '/logbook', query: { search: callSign } } },
      })
    }
  } else if (r.totalParticipations > 0 || r.managedCount > 0) {
    const n = r.totalParticipations
    out.push({
      key: 'total',
      label: t('stats.records.total'),
      value: r.managedCount > 0
        ? t('stats.records.totalValue', { n, m: r.managedCount })
        : t('stats.records.totalOnly', { n }),
    })
  }
  return out
})
</script>

<template>
  <Card v-if="rows.length" as="section">
    <SectionHeader :title="t(props.isOwn ? 'stats.records.titleOwn' : 'stats.records.titleOther')" class="mb-0" />
    <ul>
      <CardRow v-for="row in rows" :key="row.key" :label="row.label" :value="row.value">
        <template v-if="row.button" #default>
          <Button v-if="row.button.to" as-child variant="outline" size="sm">
            <RouterLink :to="row.button.to">
              {{ row.button.label }}
              <ChevronRight class="size-4" aria-hidden="true" />
            </RouterLink>
          </Button>
          <Button v-else variant="outline" size="sm" @click="emit('showCalendar')">
            <component :is="row.button.icon" class="size-4" aria-hidden="true" />
            {{ row.button.label }}
          </Button>
        </template>
      </CardRow>
    </ul>
  </Card>
</template>
