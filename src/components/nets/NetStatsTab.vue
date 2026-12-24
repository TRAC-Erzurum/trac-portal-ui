<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { SectionHeader } from '@/components/shared'
import SegmentedControl from '@/components/shared/SegmentedControl.vue'
import { Card } from '@/components/ui/card'
import NetSessionsChart from './NetSessionsChart.vue'
import { formatNetDuration } from '@/lib/net-duration'
import type { NetSummary } from '@/types/stats-pages'

type Segment = 'country' | 'city' | 'district'
type Count = { label: string; count: number }

const props = defineProps<{
  /** `null` until the attendees have loaded. */
  attendeeCount: number | null
  durationMinutes: number | null
  distribution: { byCountry: Count[]; byCity: Count[]; byDistrict: Count[] }
  summary: NetSummary | null
}>()

const { t } = useI18n()

const tiles = computed(() => {
  const out: { label: string; value: string | number }[] = []
  if (props.attendeeCount != null) out.push({ label: t('stats.net.tileAttendees'), value: props.attendeeCount })
  if (props.durationMinutes != null) out.push({ label: t('stats.net.duration'), value: formatNetDuration(props.durationMinutes, t) })
  if (props.distribution.byCity.length) out.push({ label: t('stats.net.tileCities'), value: props.distribution.byCity.length })
  if (props.distribution.byCountry.length) out.push({ label: t('stats.net.tileCountries'), value: props.distribution.byCountry.length })
  return out
})

const sessions = computed(() => props.summary?.previous ?? [])

const compareSentence = computed(() => {
  const [previous, current] = [sessions.value.at(-2), sessions.value.at(-1)]
  if (!previous || !current) return ''
  const diff = current.attendeeCount - previous.attendeeCount
  const attendees = diff === 0
    ? t('stats.net.sameAttendees')
    : t(diff > 0 ? 'stats.net.moreAttendees' : 'stats.net.fewerAttendees', { n: Math.abs(diff) })
  if (current.durationMinutes == null || previous.durationMinutes == null) {
    return t('stats.net.compareSentenceAttendees', { attendees })
  }
  const minutes = current.durationMinutes - previous.durationMinutes
  const duration = minutes === 0
    ? t('stats.net.sameDuration')
    : t(minutes > 0 ? 'stats.net.longer' : 'stats.net.shorter', { n: Math.abs(minutes) })
  return t('stats.net.compareSentence', { attendees, duration })
})

const hasDurations = computed(() => sessions.value.some((s) => s.durationMinutes != null))

const segments = computed(() =>
  ([
    { value: 'country', label: t('stats.net.countries'), items: props.distribution.byCountry },
    { value: 'city', label: t('stats.net.cities'), items: props.distribution.byCity },
    { value: 'district', label: t('stats.net.districts'), items: props.distribution.byDistrict },
  ] satisfies { value: Segment; label: string; items: Count[] }[]).filter((s) => s.items.length),
)
const picked = ref<Segment>('city')
const segment = computed(() => segments.value.find((s) => s.value === picked.value) ?? segments.value[0])
const maxCount = computed(() => Math.max(1, ...(segment.value?.items.map((x) => x.count) ?? [])))
</script>

<template>
  <div class="space-y-4">
    <dl v-if="tiles.length" class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Card v-for="tile in tiles" :key="tile.label" compact class="gap-1 text-center">
        <dt class="order-last text-xs text-muted-foreground">{{ tile.label }}</dt>
        <dd class="text-2xl font-bold tabular-nums">{{ tile.value }}</dd>
      </Card>
    </dl>

    <Card v-if="sessions.length >= 2" as="section">
      <SectionHeader as="h2" :title="t('stats.net.compareTitle')" class="mb-0" />
      <p class="text-sm">{{ compareSentence }}</p>
      <div class="grid gap-4 lg:grid-cols-2">
        <div class="min-w-0">
          <h3 class="mb-1 text-sm font-medium text-muted-foreground">{{ t('stats.net.chartAttendees') }}</h3>
          <NetSessionsChart
            :sessions="sessions"
            metric="attendeeCount"
            :average="props.summary?.average ?? null"
            :label="t('stats.net.chartAttendees')"
          />
        </div>
        <div v-if="hasDurations" class="min-w-0">
          <h3 class="mb-1 text-sm font-medium text-muted-foreground">{{ t('stats.net.chartDuration') }}</h3>
          <NetSessionsChart
            :sessions="sessions"
            metric="durationMinutes"
            :average="props.summary?.averageDuration ?? null"
            :label="t('stats.net.chartDuration')"
          />
        </div>
      </div>
    </Card>

    <Card v-if="segment" as="section">
      <SectionHeader as="h2" :title="t('stats.net.whereTitle')" class="mb-0" />
      <SegmentedControl
        v-if="segments.length > 1"
        :model-value="segment.value"
        :options="segments"
        :aria-label="t('stats.net.whereTitle')"
        @update:model-value="picked = $event"
      />
      <ol class="space-y-1.5">
        <li v-for="(item, i) in segment.items" :key="item.label" class="flex items-center gap-2">
          <span class="w-6 text-xs text-muted-foreground">{{ i + 1 }}.</span>
          <div class="min-w-0 flex-1">
            <div class="flex justify-between gap-2">
              <span class="truncate text-sm font-medium">{{ item.label }}</span>
              <span class="shrink-0 text-xs text-muted-foreground">{{ item.count }}</span>
            </div>
            <div class="mt-0.5 h-1 overflow-hidden rounded-full bg-muted">
              <div class="h-full rounded-full bg-primary/30" :style="{ width: `${(item.count / maxCount) * 100}%` }" />
            </div>
          </div>
        </li>
      </ol>
    </Card>
  </div>
</template>
