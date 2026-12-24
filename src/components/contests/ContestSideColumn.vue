<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { ChevronRight } from 'lucide-vue-next'
import { SectionHeader } from '@/components/shared'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useFormat } from '@/composables'
import { useAuthStore } from '@/stores/auth'
import type { ContestProgress } from '@/types/stats-pages'

/** Remaining çevrims (çevrim metrics) or the viewer's pending QSOs (QSO metrics). */
const props = defineProps<{
  remaining: ContestProgress['remaining']
  pendingQsoCount: number
}>()

const { t } = useI18n()
const { dateTime } = useFormat()
const auth = useAuthStore()

function canOpenPlan(branchId: string): boolean {
  if (!auth.isVolunteer) return false
  return auth.canLeadBranch(branchId)
    || !!auth.user?.branchMemberships?.some((m) => m.branchId === branchId && m.status === 'approved')
}
</script>

<template>
  <div class="min-w-0 space-y-4">
    <Card v-if="props.remaining.length" as="section">
      <SectionHeader as="h2" :title="t('stats.contest.remaining')" class="mb-0" />
      <ul class="divide-y">
        <li v-for="(net, i) in props.remaining" :key="net.netId ?? `${net.schedulerId}-${i}`" class="space-y-2 py-3 first:pt-0 last:pb-0">
          <div>
            <p class="text-sm font-medium">{{ net.name }}</p>
            <p class="text-xs text-muted-foreground">
              {{ [dateTime(net.scheduledAt), net.channel].filter(Boolean).join(' · ') }}
            </p>
          </div>
          <Button v-if="net.netId && auth.isVolunteer" as-child variant="outline" size="sm">
            <RouterLink :to="`/nets/${net.netId}`">
              {{ t('stats.openNet') }}
              <ChevronRight class="size-4" />
            </RouterLink>
          </Button>
          <Button v-else-if="!net.netId && canOpenPlan(net.branchId)" as-child variant="outline" size="sm">
            <RouterLink :to="{ path: `/branches/${net.branchId}`, query: { tab: 'plan' } }">
              {{ t('stats.contest.openPlan') }}
              <ChevronRight class="size-4" />
            </RouterLink>
          </Button>
        </li>
      </ul>
    </Card>

    <Card v-if="props.pendingQsoCount > 0" as="section" class="items-start">
      <SectionHeader as="h2" :title="t('stats.contest.next')" class="mb-0" />
      <p class="text-sm font-medium">{{ t('stats.contest.pendingOwn', { n: props.pendingQsoCount }) }}</p>
      <p class="text-xs text-muted-foreground">{{ t('stats.contest.pendingHint') }}</p>
      <Button as-child variant="outline" size="sm">
        <RouterLink :to="{ path: '/logbook', query: { status: 'UNCONFIRMED' } }">
          {{ t('stats.logbook.list') }}
          <ChevronRight class="size-4" />
        </RouterLink>
      </Button>
    </Card>
  </div>
</template>
