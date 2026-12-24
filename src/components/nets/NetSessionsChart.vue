<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import VChart from 'vue-echarts'
import '@/lib/echarts'
import { useTokenColor } from '@/composables'
import { toIntlLocale } from '@/lib/formatters'
import type { NetSummarySession } from '@/types/stats-pages'

/** Bars of a plan's sessions, the last one (this çevrim) highlighted, with a dashed average line. */
const props = defineProps<{
  sessions: NetSummarySession[]
  metric: 'attendeeCount' | 'durationMinutes'
  average: number | null
  label: string
}>()

const { t, locale } = useI18n()
const tokenColor = useTokenColor()

const option = computed(() => {
  const dayMonth = new Intl.DateTimeFormat(toIntlLocale(locale.value), { day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' })
  const axisColor = tokenColor('foreground')
  const lineColor = tokenColor('foreground', 0.08)
  const last = props.sessions.length - 1
  return {
    animationDuration: 400,
    grid: { left: 0, right: 0, top: 8, bottom: 0, containLabel: true },
    tooltip: { trigger: 'axis', confine: true },
    xAxis: {
      type: 'category',
      data: props.sessions.map((s) => dayMonth.format(new Date(s.date))),
      axisLabel: { color: axisColor, fontSize: 10 },
      axisLine: { lineStyle: { color: lineColor } },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: { color: axisColor, fontSize: 10 },
      splitLine: { lineStyle: { color: lineColor } },
    },
    series: [
      {
        type: 'bar',
        // A session without the value has no bar.
        data: props.sessions.map((s, i) => ({
          value: s[props.metric],
          itemStyle: { color: tokenColor('primary', i === last ? 1 : 0.35) },
        })),
      },
      ...(props.average == null
        ? []
        : [{
            type: 'line',
            symbol: 'none',
            silent: true,
            tooltip: { show: false },
            data: props.sessions.map(() => props.average),
            lineStyle: { color: axisColor, type: 'dashed', width: 1 },
          }]),
    ],
  }
})
</script>

<template>
  <figure class="min-w-0">
    <div role="img" :aria-label="props.label" class="h-40">
      <VChart class="size-full" :option="option" autoresize />
    </div>
    <figcaption v-if="props.average != null" class="mt-1 text-xs text-muted-foreground">
      {{ t('stats.net.average', { average: props.average }) }}
    </figcaption>
  </figure>
</template>
