<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Trophy } from 'lucide-vue-next'
import { EmptyState, ListRow, ListRowSkeleton, RowLinkButton } from '@/components/shared'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useFormat } from '@/composables'
import { api } from '@/lib/api'
import { istanbulDay } from '@/lib/istanbul-day'
import { planDisplayName } from '@/lib/scheduler-name'
import { useAuthStore } from '@/stores/auth'
import type { ContestGoal, ProfileStats } from '@/types/dashboard'
import DashboardWidget from './widgets/DashboardWidget.vue'
import { useBlockData } from './useBlockData'

const SEGMENT_LIMIT = 30

const { t, locale } = useI18n()
const { date } = useFormat()
const authStore = useAuthStore()
const operatorId = authStore.user?.operator?.id
const rank = ref<number | null>(null)

const { data, loading, failed, load } = useBlockData(async () => {
  const stats = await api.get<ProfileStats>(`/operator/${operatorId}/profile-stats`)
  const goal = stats.goals?.[0]
  rank.value = null
  if (goal && !authStore.isGuest) {
    try {
      const progress = await api.get<{ rank: number | null }>(
        `/contests/${goal.contestId}/periods/${encodeURIComponent(goal.periodKey)}/my-progress`,
      )
      rank.value = progress.rank
    } catch {
      // The rank is an optional part of the sentence.
    }
  }
  return stats
})
if (operatorId) void load()

const goals = computed(() => data.value?.goals ?? [])
const goal = computed(() => goals.value[0])

const streak = computed(() => {
  const running = (data.value?.records.streaks ?? []).filter((s) => (s.current ?? 0) >= 2)
  return [...running].sort(
    (a, b) => (b.current ?? 0) - (a.current ?? 0) || b.longest - a.longest || a.name.localeCompare(b.name),
  )[0]
})

const streakName = computed(() =>
  streak.value ? planDisplayName(streak.value, streak.value.recent?.at(-1)?.date, locale.value) : '',
)

const sentence = computed(() => {
  const calendar = data.value?.calendar
  if (!calendar) return null
  if (calendar.total === 0) return t('home.progress.plain', { n: calendar.attendedAll })
  const n = calendar.attended
  if (calendar.previousAttended == null) return t('home.progress.plain', { n })
  const d = n - calendar.previousAttended
  if (d === 0) return t('home.progress.same', { n })
  return t(d > 0 ? 'home.progress.more' : 'home.progress.less', { n, d: Math.abs(d) })
})

const mode = computed(() => {
  if (authStore.isGuest) return goals.value.length ? 'guest' : null
  if (!data.value) return null
  if (data.value.records.totalParticipations === 0) return 'first'
  return sentence.value || goal.value || streak.value ? 'progress' : null
})

const visible = computed(() => !!operatorId && (loading.value || failed.value || mode.value !== null))

const title = computed(() => {
  if (mode.value === 'guest') return t('home.progress.openContests')
  return t(mode.value === 'first' ? 'home.progress.firstTitle' : 'home.progress.title')
})

const action = computed(() => {
  if (loading.value || failed.value) return undefined
  if (mode.value === 'progress') return { to: `/operators/${operatorId}`, text: t('home.progress.card') }
  return { to: '/contests', text: t('home.progress.contests') }
})

const firstGoal = computed(() => goals.value.find((g) => g.metric === 'NET_PARTICIPATION'))

const unit = (g: ContestGoal) => t(`home.progress.unit.${g.metric}`)

/** Calendar days in Europe/Istanbul until the end day (#191 "Days"). */
const daysLeft = (g: ContestGoal) =>
  Math.max(0, (Date.parse(istanbulDay(g.endsAt)) - Date.parse(istanbulDay())) / 86_400_000)

const goalSentence = computed(() => {
  const g = goal.value
  if (!g) return ''
  const left = g.threshold - g.score
  return [
    left > 0 ? t('home.progress.remaining', { n: left, unit: unit(g) }) : t('home.progress.reached'),
    left > 0 ? t('home.progress.days', { d: daysLeft(g) }) : null,
    rank.value != null ? t('home.progress.rank', { r: rank.value }) : null,
  ]
    .filter(Boolean)
    .join(' · ')
})

/** The contest whose bar is drawn: the current goal, or the empty bar of the first goal card. */
const bar = computed(() => {
  const g = mode.value === 'first' ? firstGoal.value : goal.value
  if (!g) return null
  const score = mode.value === 'first' ? 0 : Math.min(g.score, g.threshold)
  return {
    score,
    threshold: g.threshold,
    label: `${score} / ${g.threshold} ${unit(g)}`,
    segmented: g.threshold <= SEGMENT_LIMIT,
  }
})

const sessionLabel = (session: { date: string; attended: boolean }) =>
  `${date(session.date)} · ${t(session.attended ? 'home.progress.attended' : 'home.progress.missed')}`
</script>

<template>
  <DashboardWidget v-if="visible" :icon="Trophy" :title="title" :action="action">
    <ListRowSkeleton v-if="loading" :count="3" class="px-2" />
    <EmptyState v-else-if="failed" variant="error" compact @retry="load" />

    <div v-else-if="mode === 'guest'" class="px-2">
      <ListRow
        v-for="g in goals"
        :key="g.contestId"
        :title="g.name"
        :subtitle="`${unit(g)} · ${t('home.progress.daysLeft', { d: daysLeft(g) })}`"
      >
        <template #actions>
          <RowLinkButton :to="`/contests/${g.contestId}`" :label="t('home.progress.openContest')" />
        </template>
      </ListRow>
    </div>

    <div v-else class="space-y-4 p-3">
      <template v-if="mode === 'first'">
        <div>
          <p class="font-semibold">{{ t('home.progress.firstNet') }}</p>
          <p class="text-sm text-muted-foreground">{{ t('home.progress.firstSub') }}</p>
        </div>
        <p v-if="firstGoal" class="text-sm">
          {{ t('home.progress.firstContest', { contest: firstGoal.name, n: firstGoal.threshold }) }}
        </p>
      </template>
      <p v-else-if="sentence" class="text-sm">{{ sentence }}</p>

      <div v-if="bar" class="space-y-1.5">
        <div v-if="mode === 'progress' && goal" class="flex items-baseline justify-between gap-2 text-sm">
          <span class="min-w-0 truncate font-semibold">{{ goal.name }}</span>
          <span class="shrink-0 tabular-nums">{{ goal.score }} / {{ goal.threshold }}</span>
        </div>
        <div role="img" :aria-label="bar.label">
          <div v-if="bar.segmented" class="flex gap-0.5">
            <span
              v-for="i in bar.threshold"
              :key="i"
              :class="['h-2 min-w-0 flex-1 rounded-sm', i <= bar.score ? 'bg-muted-foreground' : 'bg-muted']"
            />
          </div>
          <div v-else class="h-2 overflow-hidden rounded-sm bg-muted">
            <div class="h-full bg-muted-foreground" :style="{ width: `${(bar.score / bar.threshold) * 100}%` }" />
          </div>
        </div>
        <p v-if="mode === 'progress'" class="text-sm text-muted-foreground">{{ goalSentence }}</p>
      </div>

      <div v-if="mode === 'progress' && streak" class="space-y-1.5">
        <div class="flex items-baseline justify-between gap-2 text-sm">
          <span class="min-w-0 truncate font-semibold">{{ t('home.progress.streak') }}</span>
          <span class="shrink-0 tabular-nums">
            {{ streak.current }} · {{ t('home.progress.longest', { n: streak.longest }) }}
          </span>
        </div>
        <ul v-if="streak.recent?.length" class="flex gap-1">
          <li v-for="session in streak.recent" :key="session.netId" class="min-w-0 flex-1">
            <Tooltip tap>
              <TooltipTrigger as-child>
                <span
                  role="img"
                  tabindex="0"
                  :aria-label="sessionLabel(session)"
                  :class="[
                    'block h-4 rounded-sm border border-muted-foreground',
                    session.attended && 'bg-muted-foreground',
                  ]"
                />
              </TooltipTrigger>
              <TooltipContent>{{ sessionLabel(session) }}</TooltipContent>
            </Tooltip>
          </li>
        </ul>
        <p v-if="streak.recent?.length" class="text-xs text-muted-foreground">
          {{ t('home.progress.sessions', { n: streak.recent.length, plan: streakName }) }}
        </p>
      </div>
    </div>
  </DashboardWidget>
</template>
