<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ProgressBar from '@/components/shared/ProgressBar.vue'
import { Card } from '@/components/ui/card'
import type { ContestMetric, ContestPeriod } from '@/types/contest'
import type { ContestProgress } from '@/types/stats-pages'

/** The viewer's way to the award in a running (OPEN or GRACE) period. */
const props = defineProps<{
  progress: ContestProgress
  metric: ContestMetric
  period: ContestPeriod
  unit: string
}>()

const { t } = useI18n()

const reached = computed(() => props.progress.threshold != null && props.progress.score >= props.progress.threshold)

const headline = computed(() => {
  const { score, rank, threshold } = props.progress
  if (threshold == null) return rank == null ? '' : t('stats.contest.rankOnly', { rank, score, unit: props.unit })
  return reached.value ? t('stats.contest.reached') : t('stats.contest.more', { n: threshold - score, unit: props.unit })
})

const isNetMetric = computed(() => props.metric === 'NET_PARTICIPATION' || props.metric === 'NET_CONTROL')

// The API lists at most 5 remaining çevrims: a full list is not a known total.
const netsLeft = computed(() => {
  const count = props.progress.remaining.length
  return isNetMetric.value && props.period.status === 'OPEN' && count > 0 && count < 5 ? count : null
})

const isLastDay = computed(() => {
  const left = new Date(props.period.end).getTime() - Date.now()
  return props.period.status === 'OPEN' && left > 0 && left < 24 * 3600 * 1000
})
</script>

<template>
  <Card v-if="headline" as="section" class="gap-2">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h2 class="text-lg font-semibold">{{ headline }}</h2>
      <span v-if="props.progress.threshold != null" class="text-sm font-medium tabular-nums">
        {{ props.progress.score }} / {{ props.progress.threshold }}
      </span>
    </div>
    <template v-if="props.progress.threshold != null">
      <ProgressBar :value="props.progress.score" :max="props.progress.threshold" :label="headline" />
      <p class="text-sm text-muted-foreground">{{ t('stats.contest.everyone') }}</p>
    </template>
    <p v-if="netsLeft" class="text-sm text-muted-foreground">{{ t('stats.contest.netsLeft', { n: netsLeft }) }}</p>
    <p v-if="isLastDay" class="text-sm font-medium text-warning-strong">{{ t('stats.contest.lastDay') }}</p>
  </Card>
</template>
