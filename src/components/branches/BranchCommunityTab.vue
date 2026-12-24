<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { ChevronRight } from 'lucide-vue-next'
import VChart from 'vue-echarts'
import '@/lib/echarts'
import { DetailSheet, EmptyState, SectionHeader } from '@/components/shared'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useFormat, useTokenColor } from '@/composables'
import { api } from '@/lib/api'
import { toIntlLocale } from '@/lib/formatters'
import { istanbulDay } from '@/lib/istanbul-day'
import { useAuthStore } from '@/stores/auth'
import type { CommunityStats, InactiveMember } from '@/types/stats-pages'

const DashboardGeographyMap = defineAsyncComponent(
  () => import('@/components/dashboard/widgets/DashboardGeographyMap.vue'),
)

const props = defineProps<{
  branchId: string
  canCreateNet: boolean
  /** Branch leaders also see who has not joined for 6 months. */
  canManage: boolean
}>()

const { t, locale } = useI18n()
const { date } = useFormat()
const tokenColor = useTokenColor()
const auth = useAuthStore()

const stats = ref<CommunityStats | null>(null)
/** `null`: the branch has no completed çevrim. */
const lastNetId = ref<string | null>(null)
const loading = ref(true)
const failed = ref(false)

async function load() {
  loading.value = true
  failed.value = false
  try {
    const [data, nets] = await Promise.all([
      api.get<CommunityStats>(`/branches/${props.branchId}/community-stats`),
      api.get<{ data: { id: string }[] }>(`/branches/${props.branchId}/nets?status=completed&sort=newest&pageNumber=1&pageSize=1`),
    ])
    stats.value = data
    lastNetId.value = nets.data[0]?.id ?? null
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

const inactive = ref<InactiveMember[]>([])
const inactiveFailed = ref(false)
const showInactive = ref(false)

async function loadInactive() {
  if (!props.canManage) return
  inactiveFailed.value = false
  try {
    inactive.value = await api.get<InactiveMember[]>(`/branches/${props.branchId}/inactive-members`)
  } catch {
    inactiveFailed.value = true
  }
}

onMounted(() => {
  void load()
  void loadInactive()
})

const myOperatorId = computed(() => auth.user?.operator?.id ?? null)
const year = istanbulDay(new Date()).slice(0, 4)

function monthName(month: number, style: 'long' | 'short'): string {
  return new Intl.DateTimeFormat(toIntlLocale(locale.value), { month: style, timeZone: 'UTC' })
    .format(Date.UTC(2000, month - 1, 1))
}

// Trend
const hasTrend = computed(() => !!stats.value?.trend.some((m) => m.average != null))

const trendSentence = computed(() => {
  const current = stats.value?.trend.at(-1)
  if (current?.average == null) return ''
  const params = { month: monthName(current.month, 'long'), current: current.average }
  const previous = stats.value?.sameMonthLastYear
  return previous == null
    ? t('stats.branch.trendCurrent', params)
    : t('stats.branch.trendCompare', { ...params, previous })
})

const trendOption = computed(() => {
  const trend = stats.value?.trend ?? []
  const axisColor = tokenColor('foreground')
  const lineColor = tokenColor('foreground', 0.08)
  const primary = tokenColor('primary')
  return {
    animationDuration: 400,
    grid: { left: 0, right: 8, top: 8, bottom: 0, containLabel: true },
    tooltip: { trigger: 'axis', confine: true },
    xAxis: {
      type: 'category',
      data: trend.map((m) => monthName(m.month, 'short')),
      axisLabel: { color: axisColor, fontSize: 10 },
      axisLine: { lineStyle: { color: lineColor } },
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: axisColor, fontSize: 10 },
      splitLine: { lineStyle: { color: lineColor } },
    },
    series: [{
      type: 'line',
      // A month without a çevrim is a gap.
      data: trend.map((m) => m.average),
      connectNulls: false,
      symbolSize: 6,
      itemStyle: { color: primary },
      lineStyle: { color: primary, width: 2 },
    }],
  }
})

// Map
const geography = computed(() => ({
  cities: (stats.value?.provinces ?? []).map((p) => ({ city: p.province, count: p.count })),
}))
const selectedProvince = ref<string | null>(null)
const selected = computed(() => {
  const name = selectedProvince.value?.toLocaleLowerCase('tr-TR')
  return stats.value?.provinces.find((p) => p.province.toLocaleLowerCase('tr-TR') === name) ?? null
})
function selectProvince(province: unknown) {
  if (typeof province === 'string') selectedProvince.value = province
}

// Heatmap: 2024-01-01 was a Monday.
function weekdayName(weekday: number, style: 'long' | 'short'): string {
  return new Intl.DateTimeFormat(toIntlLocale(locale.value), { weekday: style, timeZone: 'UTC' })
    .format(Date.UTC(2024, 0, weekday))
}
const clock = (hour: number) => `${String(hour).padStart(2, '0')}:00`
const slotName = (cell: { weekday: number; hour: number }) => `${weekdayName(cell.weekday, 'long')} ${clock(cell.hour)}`
const cellText = (cell: CommunityStats['heatmap'][number]) =>
  `${slotName(cell)} · ${t('stats.net.delta', { delta: cell.average })}`

const hours = computed(() => [...new Set(stats.value?.heatmap.map((c) => c.hour))].sort((a, b) => a - b))
const maxAverage = computed(() => Math.max(1, ...(stats.value?.heatmap.map((c) => c.average) ?? [])))

const heatRows = computed(() =>
  [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
    weekday,
    cells: hours.value.map((hour) => ({
      hour,
      data: stats.value?.heatmap.find((c) => c.weekday === weekday && c.hour === hour) ?? null,
    })),
  })),
)

function cellTone(average: number): string {
  const ratio = average / maxAverage.value
  if (ratio <= 0.25) return 'bg-primary/25'
  if (ratio <= 0.5) return 'bg-primary/50'
  if (ratio <= 0.75) return 'bg-primary/75'
  return 'bg-primary'
}

const heatHeadline = computed(() => {
  const [first, second] = [...(stats.value?.heatmap ?? [])].sort((a, b) => b.average - a.average || b.netCount - a.netCount)
  if (!first) return ''
  return second
    ? t('stats.branch.heatHeadline', { first: slotName(first), second: slotName(second) })
    : t('stats.branch.heatHeadlineOne', { first: slotName(first) })
})
const pickedCell = ref('')

// Top 5 and you
const topRows = computed(() => {
  const s = stats.value
  if (!s) return []
  const rows = s.top.map((r) => ({ ...r, own: r.operatorId === myOperatorId.value }))
  if (s.me && myOperatorId.value && !rows.some((r) => r.own)) {
    rows.push({ ...s.me, operatorId: myOperatorId.value, own: true })
  }
  return rows
})
</script>

<template>
  <EmptyState v-if="failed" variant="error" @retry="load" />
  <div v-else-if="loading || !stats" class="grid gap-4 lg:grid-cols-5">
    <Skeleton class="h-64 rounded-lg lg:col-span-3" />
    <Skeleton class="h-64 rounded-lg lg:col-span-2" />
  </div>
  <EmptyState v-else-if="!lastNetId" :message="t('stats.branch.empty')" />
  <div v-else class="grid items-start gap-4 lg:grid-cols-5">
    <div class="min-w-0 space-y-4 lg:col-span-3">
      <Card v-if="hasTrend" as="section">
        <SectionHeader as="h2" :title="t('stats.branch.trendTitle')" class="mb-0">
          <template #actions>
            <Button as-child variant="outline" size="sm">
              <RouterLink :to="`/nets/${lastNetId}`">
                {{ t('stats.records.lastNet') }}
                <ChevronRight class="size-4" />
              </RouterLink>
            </Button>
          </template>
        </SectionHeader>
        <p v-if="trendSentence" class="text-sm">{{ trendSentence }}</p>
        <div role="img" :aria-label="t('stats.branch.trendCaption')" class="h-52">
          <VChart class="size-full" :option="trendOption" autoresize />
        </div>
        <p class="text-xs text-muted-foreground">{{ t('stats.branch.trendCaption') }}</p>
      </Card>

      <Card v-if="stats.provinces.length" as="section">
        <SectionHeader as="h2" :title="t('stats.branch.mapTitle')" class="mb-0" />
        <p class="text-sm text-muted-foreground">{{ t('stats.branch.mapCaption', { year }) }}</p>
        <div class="relative isolate z-0">
          <DashboardGeographyMap :data="geography" mode="total" :selected="selected?.province ?? null" @select="selectProvince" />
        </div>
        <p v-if="selected" class="text-sm font-medium" aria-live="polite">
          {{ t('stats.branch.mapTooltip', { province: selected.province, n: selected.count }) }}
        </p>
      </Card>
    </div>

    <div class="min-w-0 space-y-4 lg:col-span-2">
      <Card v-if="stats.heatmap.length" as="section">
        <SectionHeader as="h2" :title="t('stats.branch.heatTitle')" class="mb-0">
          <template v-if="props.canCreateNet" #actions>
            <Button as-child variant="outline" size="sm">
              <RouterLink :to="{ query: { tab: 'plan' } }">
                {{ t('stats.branch.plans') }}
                <ChevronRight class="size-4" />
              </RouterLink>
            </Button>
          </template>
        </SectionHeader>
        <p class="text-sm">{{ heatHeadline }}</p>
        <div
          class="grid items-center gap-1"
          :style="{ gridTemplateColumns: `auto repeat(${hours.length}, minmax(0, 1fr))` }"
        >
          <span />
          <span v-for="hour in hours" :key="hour" class="truncate text-center text-3xs text-muted-foreground">{{ String(hour).padStart(2, '0') }}</span>
          <template v-for="row in heatRows" :key="row.weekday">
            <span class="pr-1 text-xs text-muted-foreground">{{ weekdayName(row.weekday, 'short') }}</span>
            <template v-for="cell in row.cells" :key="cell.hour">
              <button
                v-if="cell.data"
                type="button"
                :class="['h-6 min-w-0 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring', cellTone(cell.data.average)]"
                :title="cellText(cell.data)"
                :aria-label="cellText(cell.data)"
                @click="pickedCell = cellText(cell.data)"
              />
              <span v-else class="h-6 rounded-sm bg-muted" />
            </template>
          </template>
        </div>
        <p v-if="pickedCell" class="text-sm font-medium" aria-live="polite">{{ pickedCell }}</p>
        <p class="text-xs text-muted-foreground">{{ t('stats.branch.heatCaption') }}</p>
      </Card>

      <Card v-if="topRows.length" as="section">
        <SectionHeader as="h2" :title="t('stats.branch.topTitle', { year })" class="mb-0" />
        <ul class="divide-y">
          <li
            v-for="row in topRows"
            :key="row.operatorId"
            :class="['flex flex-wrap items-center justify-between gap-2 px-2 py-2', row.own && 'rounded-md bg-primary/10']"
          >
            <div class="min-w-0">
              <p class="truncate text-sm font-medium">{{ row.rank }}. {{ row.callSign }}</p>
              <p class="text-xs text-muted-foreground">{{ t('stats.branch.netCount', { n: row.count }) }}</p>
            </div>
            <Button as-child variant="outline" size="sm">
              <RouterLink :to="`/operators/${row.operatorId}`">
                {{ row.own ? t('stats.myCard') : t('stats.profile') }}
                <ChevronRight class="size-4" />
              </RouterLink>
            </Button>
          </li>
        </ul>
      </Card>
    </div>
  </div>

  <template v-if="props.canManage">
    <EmptyState v-if="inactiveFailed" compact variant="error" @retry="loadInactive" />
    <Card v-else-if="inactive.length" as="section" class="mt-4 items-start">
      <SectionHeader as="h2" :title="t('stats.branch.followTitle')" class="mb-0" />
      <p class="text-sm font-medium">{{ t('stats.branch.inactive', { n: inactive.length }) }}</p>
      <p class="text-xs text-muted-foreground">{{ t('stats.branch.adminsOnly') }}</p>
      <Button variant="outline" size="sm" @click="showInactive = true">
        {{ t('stats.branch.openMembers') }}
        <ChevronRight class="size-4" />
      </Button>
    </Card>

    <DetailSheet :open="showInactive" :title="t('stats.branch.inactiveTitle')" @update:open="showInactive = $event">
      <ul class="divide-y">
        <li v-for="member in inactive" :key="member.operatorId" class="flex items-center justify-between gap-3 py-2">
          <div class="min-w-0">
            <p class="truncate text-sm font-medium">{{ member.callSign }}</p>
            <p v-if="member.fullName" class="truncate text-xs text-muted-foreground">{{ member.fullName }}</p>
            <p class="text-xs text-muted-foreground">
              {{ member.lastParticipation ? date(member.lastParticipation) : t('stats.branch.never') }}
            </p>
          </div>
          <Button as-child variant="outline" size="sm">
            <RouterLink :to="`/operators/${member.operatorId}`">
              {{ t('stats.profile') }}
              <ChevronRight class="size-4" />
            </RouterLink>
          </Button>
        </li>
      </ul>
    </DetailSheet>
  </template>
</template>
