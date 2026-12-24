<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { Award, ChevronRight, Share2 } from 'lucide-vue-next'
import { EmptyState, SectionHeader } from '@/components/shared'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import NetSessionsChart from './NetSessionsChart.vue'
import NetSummaryMap, { type DistrictGroup } from './NetSummaryMap.vue'
import { toIntlLocale } from '@/lib/formatters'
import { formatNetDuration } from '@/lib/net-duration'
import type { NetSummary } from '@/types/stats-pages'

const props = defineProps<{
  summary: NetSummary | null
  failed: boolean
  myOperatorId: string | null
  showCertificate: boolean
  canShare: boolean
  isSharing: boolean
  /** Empty when no attendee was geocoded: the map is left out. */
  mapGroups: DistrictGroup[]
  tileUrl: string
  tileAttribution?: string
  branchCity?: string
  attendeeCities: string[]
}>()

const emit = defineEmits<{ certificate: []; share: []; retry: [] }>()

const { t, locale } = useI18n()

const headline = computed(() => {
  const s = props.summary
  if (!s) return ''
  const sessions = s.previous
  const current = sessions.at(-1)
  if (current && sessions.length >= 2) {
    const earlier = sessions.slice(0, -1)
    if (s.isWeekly && earlier.every((session) => session.attendeeCount < current.attendeeCount)) {
      const weekMs = 7 * 24 * 3600 * 1000
      return t('stats.net.headlineBusiest', {
        count: s.attendeeCount,
        weeks: Math.round((new Date(current.date).getTime() - new Date(sessions[0]!.date).getTime()) / weekMs) + 1,
        weekday: new Intl.DateTimeFormat(toIntlLocale(locale.value), { weekday: 'long', timeZone: 'Europe/Istanbul' })
          .format(new Date(current.date)),
      })
    }
    if (s.average != null) {
      return t('stats.net.headlineAverage', { count: s.attendeeCount, n: sessions.length, average: s.average })
    }
  }
  return t('stats.net.headlineCount', { count: s.attendeeCount })
})

const absent = computed(() => props.summary?.me?.attended === false)

const fields = computed(() => {
  const s = props.summary
  if (!s) return []
  const out: { label: string; value: string }[] = []
  const me = s.me
  if (me?.attended) {
    if (me.position != null) out.push({ label: t('stats.net.position'), value: `${me.position}. / ${s.attendeeCount}` })
    if (me.readability != null && me.signalStrength != null) {
      out.push({ label: t('stats.net.report'), value: `${me.readability}${me.signalStrength}` })
    }
    if (me.seriesCount != null) out.push({ label: t('stats.net.series'), value: t('stats.net.seriesValue', { n: me.seriesCount }) })
  }
  if (s.average != null) {
    const delta = s.attendeeCount - s.average
    out.push({
      label: t('stats.net.vsAverage'),
      value: delta === 0 ? t('stats.net.same') : t('stats.net.delta', { delta: delta > 0 ? `+${delta}` : delta }),
    })
  }
  if (s.durationMinutes != null) out.push({ label: t('stats.net.duration'), value: formatNetDuration(s.durationMinutes, t) })
  return out
})

const hasMine = computed(() => props.mapGroups.some((g) => g.mine))

const outsideCount = computed(() => {
  const home = props.branchCity?.trim().toLocaleLowerCase('tr-TR')
  if (!home) return 0
  return props.attendeeCities.filter((city) => city.trim().toLocaleLowerCase('tr-TR') !== home).length
})
</script>

<template>
  <Card as="section">
    <SectionHeader as="h2" :title="t('stats.net.title')" class="mb-0">
      <template v-if="props.showCertificate || props.canShare" #actions>
        <Button v-if="props.showCertificate" variant="outline" size="sm" @click="emit('certificate')">
          <Award class="size-4" />
          {{ t('stats.net.downloadMine') }}
        </Button>
        <Button v-if="props.canShare" variant="outline" size="sm" :loading="props.isSharing" @click="emit('share')">
          <Share2 class="size-4" />
          {{ t('stats.net.share') }}
        </Button>
      </template>
    </SectionHeader>

    <EmptyState v-if="props.failed" compact variant="error" @retry="emit('retry')" />
    <Skeleton v-else-if="!props.summary" class="h-48 w-full rounded-lg" />
    <div v-else :class="['grid gap-4', props.mapGroups.length && 'lg:grid-cols-2']">
      <div class="min-w-0 space-y-4">
        <p class="text-lg font-semibold">{{ headline }}</p>
        <p v-if="absent" class="text-sm text-muted-foreground">{{ t('stats.net.absent') }}</p>
        <dl v-if="fields.length" class="flex flex-wrap gap-x-7 gap-y-2">
          <div v-for="field in fields" :key="field.label">
            <dt class="text-3xs tracking-wide text-muted-foreground uppercase">{{ field.label }}</dt>
            <dd class="text-xl font-bold tabular-nums">{{ field.value }}</dd>
          </div>
        </dl>
        <NetSessionsChart
          v-if="props.summary.previous.length >= 2"
          :sessions="props.summary.previous"
          metric="attendeeCount"
          :average="props.summary.average"
          :label="headline"
        />
        <Button v-if="props.myOperatorId" as-child variant="outline" size="sm">
          <RouterLink :to="`/operators/${props.myOperatorId}`">
            {{ t('stats.net.openCard') }}
            <ChevronRight class="size-4" />
          </RouterLink>
        </Button>
      </div>

      <figure v-if="props.mapGroups.length" class="flex min-w-0 flex-col gap-1">
        <NetSummaryMap class="flex-1" :groups="props.mapGroups" :tile-url="props.tileUrl" :attribution="props.tileAttribution" />
        <figcaption class="text-xs text-muted-foreground">
          {{ t('stats.net.mapCaption') }}
          <template v-if="hasMine">{{ t('stats.net.mapMine') }}</template>
          <template v-if="outsideCount > 0">{{ t('stats.net.outside', { province: props.branchCity, n: outsideCount }) }}</template>
        </figcaption>
      </figure>
    </div>
  </Card>
</template>
