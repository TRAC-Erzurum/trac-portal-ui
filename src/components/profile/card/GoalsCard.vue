<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ChevronRight } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import ProgressBar from '@/components/shared/ProgressBar.vue'
import SectionHeader from '@/components/shared/SectionHeader.vue'
import type { ContestMetric } from '@/types/contest'
import type { ContestGoal } from '@/types/profile-stats'

const props = defineProps<{ goals: ContestGoal[]; isGuest: boolean }>()

const { t } = useI18n()

const UNIT_KEY: Record<ContestMetric, string> = {
  NET_PARTICIPATION: 'stats.contest.unit.net',
  NET_CONTROL: 'stats.contest.unit.netControl',
  CONFIRMED_QSO: 'stats.contest.unit.qso',
  UNIQUE_STATIONS: 'stats.contest.unit.stations',
}

const unit = (goal: ContestGoal) => t(UNIT_KEY[goal.metric])

const sentence = (goal: ContestGoal) => {
  const days = Math.max(1, Math.ceil((Date.parse(goal.endsAt) - Date.now()) / 86_400_000))
  return goal.score >= goal.threshold
    ? t('stats.goals.reached', { days })
    : t('stats.goals.remaining', { n: goal.threshold - goal.score, unit: unit(goal), days })
}
</script>

<template>
  <Card as="section">
    <SectionHeader :title="t(props.isGuest ? 'stats.goals.titleGuest' : 'stats.goals.title')" class="mb-0" />
    <ul>
      <li v-for="goal in props.goals" :key="goal.contestId" class="space-y-2 border-t py-3 first:border-t-0 first:pt-0 last:pb-0">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <p class="min-w-0 text-sm font-medium break-words">{{ goal.name }}</p>
          <p class="text-sm text-muted-foreground tabular-nums">{{ goal.score }} / {{ goal.threshold }} {{ unit(goal) }}</p>
        </div>
        <ProgressBar :value="goal.score" :max="goal.threshold" :label="goal.name" />
        <p class="text-sm">{{ sentence(goal) }}</p>
        <div v-if="goal.pendingQsoCount > 0" class="flex flex-wrap items-center gap-2">
          <p class="text-sm text-muted-foreground">{{ t('stats.goals.pending', { n: goal.pendingQsoCount }) }}</p>
          <Button as-child variant="outline" size="sm">
            <RouterLink to="/logbook?status=UNCONFIRMED">
              {{ t('stats.goals.pendingAction') }}
              <ChevronRight class="size-4" aria-hidden="true" />
            </RouterLink>
          </Button>
        </div>
        <Button as-child variant="outline" size="sm">
          <RouterLink :to="`/contests/${goal.contestId}`">
            {{ t('stats.goals.open') }}
            <ChevronRight class="size-4" aria-hidden="true" />
          </RouterLink>
        </Button>
      </li>
    </ul>
  </Card>
</template>
