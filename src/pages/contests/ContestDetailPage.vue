<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Building2, CalendarClock, Medal, Pencil, Target, Trash2, Trophy, XCircle } from 'lucide-vue-next'
import { ActionMenu, ConfirmDialog, DetailPageSkeleton, EmptyState, SectionHeader, StatusBadge, type ActionMenuItem } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import AppLayout from '@/components/layout/AppLayout.vue'
import ContestSheet from '@/components/contests/ContestSheet.vue'
import { translateError } from '@/i18n'
import { formatDateTime } from '@/lib/formatters'
import { contestGraceLabel, contestRecurrenceLabel } from '@/constants/contest'
import { contestPeriodLabel } from '@/lib/contest-period'
import { CONTEST_PERIOD_STATUS_TONE } from '@/lib/status-tones'
import { api, loadFailureState, type ApiError, type LoadState } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import type { ContestDetail, ContestPeriod, StandingsResponse, StandingRow, BreakdownItem, ContestPeriodStatus } from '@/types/contest'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const contest = ref<ContestDetail | null>(null)
const selectedPeriodKey = ref<string>("")
const standings = ref<StandingsResponse | null>(null)
const loadState = ref<LoadState>('loading')
const isLoadingStandings = ref(false)
const standingsFailed = ref(false)

const breakdownOperator = ref<StandingRow | null>(null)
const breakdownItems = ref<BreakdownItem[]>([])
const isLoadingBreakdown = ref(false)
const breakdownFailed = ref(false)

const isEditSheetOpen = ref(false)
const showCancelDialog = ref(false)
const showDeleteDialog = ref(false)
const isBusy = ref(false)

const canOpenProfiles = computed(() => authStore.isVolunteer)


const periodStatusLabels = computed<Record<ContestPeriodStatus, string>>(() => ({
  UPCOMING: t('contests.periodUpcoming'),
  OPEN: t('contests.periodOpen'),
  GRACE: t('contests.periodGrace'),
  FINALIZED: t('contests.periodFinalized'),
  CANCELLED: t('contests.periodCancelled'),
}))

function periodLabel(p: ContestPeriod): string {
  return contestPeriodLabel(p.key, t, locale.value)
}

const periods = computed<ContestPeriod[]>(() =>
  [...(contest.value?.periods ?? [])].reverse(),
)

const currentPeriod = computed(() =>
  contest.value?.periods.find((p) => p.key === selectedPeriodKey.value) ?? null,
)

const fetchContest = async () => {
  try {
    contest.value = await api.get<ContestDetail>(`/contests/${route.params.id}`)
    if (contest.value.periods.length > 0 && !selectedPeriodKey.value) {
      selectedPeriodKey.value = periods.value.find((p) => p.status === 'OPEN' || p.status === 'GRACE')?.key ?? periods.value[0].key
    }
    loadState.value = 'ready'
  } catch (e) {
    loadState.value = loadFailureState(e)
  }
}

const reloadContest = () => {
  loadState.value = 'loading'
  fetchContest()
}

const fetchStandings = async () => {
  if (!selectedPeriodKey.value) return
  isLoadingStandings.value = true
  standingsFailed.value = false
  try {
    standings.value = await api.get<StandingsResponse>(`/contests/${route.params.id}/periods/${selectedPeriodKey.value}/standings`)
  } catch {
    standings.value = null
    standingsFailed.value = true
  } finally {
    isLoadingStandings.value = false
  }
}

watch(selectedPeriodKey, () => fetchStandings())

const openBreakdown = async (row: StandingRow) => {
  breakdownOperator.value = row
  isLoadingBreakdown.value = true
  breakdownFailed.value = false
  try {
    breakdownItems.value = await api.get<BreakdownItem[]>(`/contests/${route.params.id}/periods/${selectedPeriodKey.value}/participants/${row.operatorId}`)
  } catch {
    breakdownItems.value = []
    breakdownFailed.value = true
  } finally {
    isLoadingBreakdown.value = false
  }
}

const cancelContest = async () => {
  if (!contest.value) return
  isBusy.value = true
  try {
    await api.post(`/branches/${contest.value.branchId}/contests/${contest.value.id}/cancel`)
    toast.success(t("contests.cancelled"))
    showCancelDialog.value = false
    await fetchContest()
    await fetchStandings()
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isBusy.value = false
  }
}

const deleteContest = async () => {
  if (!contest.value) return
  isBusy.value = true
  try {
    await api.delete(`/branches/${contest.value.branchId}/contests/${contest.value.id}`)
    toast.success(t("contests.deleted"))
    router.push("/contests")
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isBusy.value = false
  }
}

/** "Tek sefer · 21.12.2026 10:00 – 28.12.2026 18:00" or "Haftalık · 21.12.2026 03:00'dan itibaren". */
const scheduleSummary = computed(() => {
  const c = contest.value
  if (!c) return ''
  const recurrence = contestRecurrenceLabel(c.recurrence, t)
  const start = formatDateTime(c.startsAt, locale.value)
  if (c.recurrence === 'ONE_TIME') return `${recurrence} · ${start} – ${formatDateTime(c.endsAt, locale.value)}`
  if (c.endsAt) return `${recurrence} · ${start} – ${formatDateTime(c.endsAt, locale.value)}`
  return `${recurrence} · ${t('contests.fromDate', { date: start })}`
})

const canDelete = computed(() =>
  !!contest.value && new Date(contest.value.startsAt).getTime() > Date.now(),
)

const headerActions = computed<ActionMenuItem[]>(() => {
  const c = contest.value
  if (!c?.canManage) return []
  const items: ActionMenuItem[] = [
    { key: 'edit', label: t('contests.edit'), icon: Pencil, onSelect: () => { isEditSheetOpen.value = true } },
  ]
  if (!c.cancelledAt) {
    items.push({ key: 'cancel', label: t('contests.cancel'), icon: XCircle, onSelect: () => { showCancelDialog.value = true } })
  }
  if (canDelete.value) {
    items.push({ key: 'delete', label: t('contests.delete'), icon: Trash2, destructive: true, onSelect: () => { showDeleteDialog.value = true } })
  }
  return items
})

onMounted(() => fetchContest())
</script>

<template>
  <AppLayout :title="contest?.name ?? t('nav.contests')" :breadcrumb-label="contest?.name ?? undefined">
    <div class="space-y-6">
      <DetailPageSkeleton v-if="loadState === 'loading'" :sections="1" />

      <EmptyState v-else-if="loadState === 'notFound'" :message="t('error.notFound')">
        <template #action>
          <Button as-child variant="outline" size="sm">
            <RouterLink to="/contests">{{ t('common.backToList') }}</RouterLink>
          </Button>
        </template>
      </EmptyState>

      <EmptyState v-else-if="loadState === 'error' || !contest" variant="error" @retry="reloadContest" />

      <template v-else>
        <div class="flex flex-col sm:flex-row gap-4 sm:gap-6">
          <div class="flex justify-center sm:justify-start shrink-0">
            <div class="size-24 rounded-lg border bg-muted/30 flex items-center justify-center">
              <Trophy class="size-12 text-warning" aria-hidden="true" />
            </div>
          </div>
          <div class="flex-1 min-w-0 space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span class="flex items-center gap-2">
                  <Building2 class="size-4 shrink-0" aria-hidden="true" />
                  {{ contest.organizer.isHeadquarters ? t('contests.headquarters') : contest.organizer.name }}
                </span>
                <span class="flex items-center gap-2">
                  <CalendarClock class="size-4 shrink-0" aria-hidden="true" />
                  {{ scheduleSummary }}
                </span>
                <StatusBadge v-if="contest.cancelledAt" :tone="CONTEST_PERIOD_STATUS_TONE.CANCELLED">
                  {{ t('contests.periodCancelled') }}
                </StatusBadge>
              </div>
              <ActionMenu v-if="headerActions.length" :actions="headerActions" :visible="2" />
            </div>
            <p v-if="contest.description" class="text-sm whitespace-pre-line">{{ contest.description }}</p>
            <dl class="grid grid-cols-1 sm:grid-cols-3 gap-y-4 gap-x-8">
              <div>
                <dt class="text-xs text-muted-foreground">{{ t('contests.sectionScoring') }}</dt>
                <dd class="font-medium">{{ t(`contests.scoring.${contest.metric}.title`) }}</dd>
                <dd class="text-xs text-muted-foreground">{{ t(`contests.scoring.${contest.metric}.rule`) }}</dd>
              </div>
              <div>
                <dt class="text-xs text-muted-foreground">{{ t('contests.sectionCertificate') }}</dt>
                <dd v-if="contest.rankCount" class="font-medium">
                  {{ t('contests.rankCertificate', { count: contest.rankCount }) }}
                  <span v-if="contest.rankCertificateTemplateName" class="block text-xs font-normal text-muted-foreground">{{ contest.rankCertificateTemplateName }}</span>
                </dd>
                <dd v-if="contest.thresholdValue" class="font-medium" :class="contest.rankCount ? 'mt-1' : ''">
                  {{ t('contests.thresholdCertificate', { value: contest.thresholdValue }) }}
                  <span v-if="contest.thresholdCertificateTemplateName" class="block text-xs font-normal text-muted-foreground">{{ contest.thresholdCertificateTemplateName }}</span>
                </dd>
              </div>
              <div>
                <dt class="text-xs text-muted-foreground">{{ t('contests.grace') }}</dt>
                <dd class="font-medium">{{ contestGraceLabel(contest.graceHours, t) }}</dd>
              </div>
            </dl>
          </div>
        </div>

        <Separator class="my-8" />

        <section>
          <SectionHeader :icon="Trophy" :title="t('contests.standings')">
            <template v-if="periods.length > 1" #actions>
              <Select v-model="selectedPeriodKey">
                <SelectTrigger class="w-auto min-w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="p in periods" :key="p.key" :value="p.key">{{ periodLabel(p) }} · {{ periodStatusLabels[p.status] }}</SelectItem>
                </SelectContent>
              </Select>
            </template>
          </SectionHeader>

          <div v-if="currentPeriod" class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mb-3">
            <StatusBadge :tone="CONTEST_PERIOD_STATUS_TONE[currentPeriod.status]">{{ periodStatusLabels[currentPeriod.status] }}</StatusBadge>
            <span>{{ formatDateTime(currentPeriod.start, locale) }} – {{ formatDateTime(currentPeriod.end, locale) }}</span>
            <span v-if="currentPeriod.status === 'GRACE'">{{ t('contests.finalizesAt', { time: formatDateTime(currentPeriod.finalizesAt, locale) }) }}</span>
          </div>

          <EmptyState v-if="currentPeriod?.status === 'UPCOMING'" :message="t('contests.notStarted')" />
          <p v-else-if="currentPeriod && (currentPeriod.status === 'OPEN' || currentPeriod.status === 'GRACE')" class="text-xs text-muted-foreground mb-3">{{ t('contests.liveNote') }}</p>

          <div v-if="isLoadingStandings" class="space-y-2">
            <Skeleton v-for="i in 4" :key="i" class="h-10 rounded-lg" />
          </div>
          <EmptyState v-else-if="standingsFailed" variant="error" @retry="fetchStandings" />
          <div v-else-if="standings && standings.standings.length > 0" class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="text-left text-xs text-muted-foreground border-b">
                  <th class="py-2 pr-3">{{ t('contests.rank') }}</th>
                  <th class="py-2 pr-3">{{ t('contests.callSign') }}</th>
                  <th class="py-2 pr-3">{{ t('operators.name') }}</th>
                  <th class="py-2 pr-3">{{ t('contests.score') }}</th>
                  <th class="py-2">{{ t('contests.awards') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in standings.standings" :key="row.operatorId" class="border-b cursor-pointer hover:bg-muted/40" @click="openBreakdown(row)">
                  <td class="py-2 pr-3 font-medium">{{ row.rank }}</td>
                  <td class="py-2 pr-3">
                    <RouterLink v-if="canOpenProfiles" :to="`/operators/${row.operatorId}`" class="font-mono text-primary hover:underline" @click.stop>{{ row.callSign }}</RouterLink>
                    <span v-else class="font-mono">{{ row.callSign }}</span>
                  </td>
                  <td class="py-2 pr-3">{{ row.operatorName }}</td>
                  <td class="py-2 pr-3">{{ row.score }}</td>
                  <td class="py-2">
                    <StatusBadge v-for="a in row.awards" :key="a" class="mr-1">
                      <template #icon><component :is="a === 'RANK' ? Medal : Target" aria-hidden="true" /></template>
                      {{ a === 'RANK' ? t('contests.awardTypeRank') : t('contests.awardTypeThreshold') }}
                    </StatusBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <EmptyState v-else-if="standings && currentPeriod?.status !== 'UPCOMING'" :message="t('contests.noStandings')" />
        </section>
      </template>

      <!-- Room above the mobile bottom navigation -->
      <div class="pb-16 lg:pb-0" aria-hidden="true" />
    </div>

    <ContestSheet :open="isEditSheetOpen" :contest="contest" @update:open="isEditSheetOpen = $event" @saved="fetchContest()" />

    <Sheet :open="!!breakdownOperator" @update:open="breakdownOperator = null">
      <SheetContent class="sm:max-w-md overflow-y-auto px-4 sm:px-6">
        <SheetHeader>
          <SheetTitle>{{ breakdownOperator?.callSign }}</SheetTitle>
          <SheetDescription>{{ breakdownOperator?.operatorName }}</SheetDescription>
        </SheetHeader>
        <div class="py-4 px-1 space-y-2">
          <template v-if="isLoadingBreakdown">
            <Skeleton v-for="i in 3" :key="i" class="h-16 rounded-lg" />
          </template>
          <EmptyState
            v-else-if="breakdownFailed"
            compact
            variant="error"
            @retry="breakdownOperator && openBreakdown(breakdownOperator)"
          />
          <EmptyState v-else-if="breakdownItems.length === 0" compact :message="t('contests.noBreakdown')" />
          <div v-for="(item, i) in breakdownItems" :key="i" class="rounded-lg border p-3 text-sm">
            <div class="flex items-center justify-between gap-2">
              <span class="font-medium">{{ item.kind === 'net' ? t('contests.netItem') : t('contests.qsoItem') }}</span>
              <span v-if="!item.counted" class="text-xs text-warning-strong">{{ t('contests.notCounted') }}</span>
            </div>
            <div v-if="item.kind === 'net'" class="text-xs text-muted-foreground mt-1">
              {{ [item.netName, item.stationCallSign, item.at ? formatDateTime(item.at, locale) : ''].filter(Boolean).join(' — ') }}
            </div>
            <div v-else class="text-xs text-muted-foreground mt-1">
              {{ [item.counterpart, item.band, item.mode, item.at ? formatDateTime(item.at, locale) : ''].filter(Boolean).join(' · ') }}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>

    <ConfirmDialog
      v-model:open="showCancelDialog"
      :title="t('contests.cancelConfirmTitle')"
      :description="t('contests.cancelConfirm')"
      :confirm-label="t('contests.cancel')"
      destructive
      :loading="isBusy"
      @confirm="cancelContest"
    />

    <ConfirmDialog
      v-model:open="showDeleteDialog"
      :title="t('contests.deleteConfirmTitle')"
      :description="t('contests.deleteConfirm')"
      :confirm-label="t('contests.delete')"
      destructive
      :loading="isBusy"
      @confirm="deleteContest"
    />
  </AppLayout>
</template>
