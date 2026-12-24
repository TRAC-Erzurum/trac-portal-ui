<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useFormat } from '@/composables'
import { toast } from 'vue-sonner'
import { Building2, CalendarClock, ChevronRight, Pencil, Trash2, Trophy, User, XCircle } from 'lucide-vue-next'
import { ActionMenu, ConfirmDialog, DetailPageSkeleton, DetailSheet, EmptyState, ListRow, ListRowSkeleton, PageTabs, SectionHeader, StatusBadge, type ActionMenuItem, type ListRowField } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Card } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import AppLayout from '@/components/layout/AppLayout.vue'
import ContestSheet from '@/components/contests/ContestSheet.vue'
import ContestProgressCard from '@/components/contests/ContestProgressCard.vue'
import ContestSideColumn from '@/components/contests/ContestSideColumn.vue'
import type { PageTab } from '@/composables'
import type { ContestProgress } from '@/types/stats-pages'
import { translateError } from '@/i18n'
import { contestGraceLabel, contestRecurrenceLabel } from '@/constants/contest'
import { contestPeriodLabel } from '@/lib/contest-period'
import { CONTEST_PERIOD_STATUS_TONE } from '@/lib/status-tones'
import { api, loadFailureState, type ApiError, type LoadState } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import type { ContestDetail, ContestPeriod, StandingsResponse, StandingRow, BreakdownItem, ContestPeriodStatus } from '@/types/contest'

const { t } = useI18n()
const { dateTime, monthYear } = useFormat()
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
  return contestPeriodLabel(p.key, t, (d) => monthYear(d, { utc: true }))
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

const myOperatorId = computed(() => authStore.user?.operator?.id ?? null)

const progress = ref<ContestProgress | null>(null)
const isLoadingProgress = ref(false)
const progressFailed = ref(false)

const isRunning = computed(() => currentPeriod.value?.status === 'OPEN' || currentPeriod.value?.status === 'GRACE')

async function fetchProgress() {
  const key = selectedPeriodKey.value
  progress.value = null
  progressFailed.value = false
  if (!key || !myOperatorId.value || !isRunning.value) return
  isLoadingProgress.value = true
  try {
    const data = await api.get<ContestProgress>(`/contests/${route.params.id}/periods/${key}/my-progress`)
    if (selectedPeriodKey.value === key) progress.value = data
  } catch {
    if (selectedPeriodKey.value === key) progressFailed.value = true
  } finally {
    isLoadingProgress.value = false
  }
}

const myItems = ref<BreakdownItem[]>([])
const isLoadingMyItems = ref(false)
const myItemsFailed = ref(false)

/** The viewer has a score of their own only in a period that has started and was not cancelled. */
const showMine = computed(() =>
  !!myOperatorId.value && currentPeriod.value?.status !== 'UPCOMING' && currentPeriod.value?.status !== 'CANCELLED',
)

async function fetchMyItems() {
  const key = selectedPeriodKey.value
  myItems.value = []
  myItemsFailed.value = false
  if (!key || !showMine.value) return
  isLoadingMyItems.value = true
  try {
    const data = await api.get<BreakdownItem[]>(`/contests/${route.params.id}/periods/${key}/participants/${myOperatorId.value}`)
    if (selectedPeriodKey.value === key) myItems.value = data
  } catch {
    if (selectedPeriodKey.value === key) myItemsFailed.value = true
  } finally {
    isLoadingMyItems.value = false
  }
}

const showAllStandings = ref(false)
const myStanding = computed(() => standings.value?.standings.find((r) => r.operatorId === myOperatorId.value) ?? null)

/** The first five in API order, plus the viewer's row when it is not among them. */
const shownStandings = computed(() => {
  const rows = standings.value?.standings ?? []
  if (showAllStandings.value) return rows
  const top = rows.slice(0, 5)
  return myStanding.value && !top.includes(myStanding.value) ? [...top, myStanding.value] : top
})

/** A viewer without a score is not in the standings: a "Sen" row with 0 and no rank. */
const showZeroRow = computed(() => showMine.value && !!standings.value && !myStanding.value)

const tabs = computed<PageTab[]>(() => [
  { value: 'standings', label: t('stats.tab.standings'), count: standings.value?.standings.length ?? null },
  {
    value: 'mine',
    label: t('stats.tab.mine'),
    count: standings.value ? (myStanding.value?.score ?? 0) : null,
    visible: showMine.value,
  },
  { value: 'rules', label: t('stats.tab.rules') },
])

const unit = computed(() => {
  const keys = {
    NET_PARTICIPATION: 'stats.contest.unit.net',
    NET_CONTROL: 'stats.contest.unit.netControl',
    CONFIRMED_QSO: 'stats.contest.unit.qso',
    UNIQUE_STATIONS: 'stats.contest.unit.stations',
  } as const
  return contest.value ? t(keys[contest.value.metric]) : ''
})

const isQsoMetric = computed(() => contest.value?.metric === 'CONFIRMED_QSO' || contest.value?.metric === 'UNIQUE_STATIONS')
const sideRemaining = computed(() => (isQsoMetric.value ? [] : progress.value?.remaining ?? []))
const sidePending = computed(() => (isQsoMetric.value ? progress.value?.pendingQsoCount ?? 0 : 0))
const hasSide = computed(() => sideRemaining.value.length > 0 || sidePending.value > 0)

watch(selectedPeriodKey, () => {
  showAllStandings.value = false
  fetchStandings()
  fetchProgress()
  fetchMyItems()
})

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
    await fetchProgress()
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

/** "Tek sefer · 21 Ara 2026 10:00 UTC – 28 Ara 2026 18:00 UTC" or "Haftalık · 21 Ara 2026 00:00 UTC itibarıyla". */
const scheduleSummary = computed(() => {
  const c = contest.value
  if (!c) return ''
  const recurrence = contestRecurrenceLabel(c.recurrence, t)
  const start = dateTime(c.startsAt, { utc: true })
  if (c.recurrence === 'ONE_TIME') return `${recurrence} · ${start} – ${dateTime(c.endsAt, { utc: true })}`
  if (c.endsAt) return `${recurrence} · ${start} – ${dateTime(c.endsAt, { utc: true })}`
  return `${recurrence} · ${t('contests.fromDate', { date: start })}`
})

const canDelete = computed(() =>
  !!contest.value && new Date(contest.value.startsAt).getTime() > Date.now(),
)

const hasStandingOperators = computed(() =>
  !!standings.value?.standings.some((r) => !!r.operatorName),
)

const hasStandingAwards = computed(() =>
  !!standings.value?.standings.some((r) => r.awards.length > 0),
)

function breakdownLine(item: BreakdownItem): string {
  const at = item.at ? dateTime(item.at, { utc: true }) : ''
  return item.kind === 'net'
    ? [item.netName, item.stationCallSign, at].filter(Boolean).join(' — ')
    : [item.counterpart, item.band, item.mode, at].filter(Boolean).join(' · ')
}

function standingFields(row: StandingRow): ListRowField[] {
  const result: ListRowField[] = [
    { label: t('list.field.points'), value: row.score, numeric: true, priority: 1 },
  ]
  if (hasStandingOperators.value) {
    result.push({
      label: t('list.field.operator'),
      value: row.operatorName || '—',
      priority: 2,
      width: 'lg',
    })
  }
  if (hasStandingAwards.value) {
    const awardLabels = row.awards
      .map((a) => (a === 'RANK' ? t('contests.awardTypeRank') : t('contests.awardTypeThreshold')))
      .join(', ')
    result.push({
      label: t('contests.awards'),
      value: awardLabels || '—',
      priority: 2,
    })
  }
  return result
}

function standingMenu(row: StandingRow): ActionMenuItem[] | undefined {
  if (!canOpenProfiles.value) return undefined
  return [
    {
      key: 'profile',
      label: t('operators.profile'),
      icon: User,
      onSelect: () => {
        void router.push(`/operators/${row.operatorId}`)
      },
    },
  ]
}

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
    <template #actions>
      <ActionMenu v-if="contest && headerActions.length" :actions="headerActions" :visible="2" size="default" />
    </template>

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
            </div>
            <p v-if="contest.description" class="text-sm whitespace-pre-line">{{ contest.description }}</p>
          </div>
        </div>

        <div class="space-y-3">
          <Select v-if="periods.length > 1" v-model="selectedPeriodKey">
            <SelectTrigger class="w-auto min-w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem v-for="p in periods" :key="p.key" :value="p.key">{{ periodLabel(p) }} · {{ periodStatusLabels[p.status] }}</SelectItem>
            </SelectContent>
          </Select>

          <div v-if="currentPeriod" class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <StatusBadge :tone="CONTEST_PERIOD_STATUS_TONE[currentPeriod.status]">{{ periodStatusLabels[currentPeriod.status] }}</StatusBadge>
            <span>{{ dateTime(currentPeriod.start, { utc: true }) }} – {{ dateTime(currentPeriod.end, { utc: true }) }}</span>
            <span v-if="currentPeriod.status === 'GRACE'">{{ t('contests.finalizesAt', { time: dateTime(currentPeriod.finalizesAt, { utc: true }) }) }}</span>
          </div>
        </div>

        <template v-if="myOperatorId && isRunning && currentPeriod">
          <Skeleton v-if="isLoadingProgress" class="h-28 w-full rounded-lg" />
          <EmptyState v-else-if="progressFailed" compact variant="error" @retry="fetchProgress" />
          <ContestProgressCard
            v-else-if="progress"
            :progress="progress"
            :metric="contest.metric"
            :period="currentPeriod"
            :unit="unit"
          />
        </template>

        <div :class="['grid gap-6', hasSide && 'lg:grid-cols-[minmax(0,1fr)_20rem]']">
          <div class="min-w-0">
            <PageTabs :tabs="tabs" default-value="standings">
              <template #standings>
                <EmptyState v-if="currentPeriod?.status === 'UPCOMING'" :message="t('contests.notStarted')" />
                <section v-else>
                  <SectionHeader as="h2" :icon="Trophy" :title="showAllStandings ? t('contests.standings') : t('stats.contest.topTitle')" />
                  <p v-if="isRunning" class="text-xs text-muted-foreground mb-3">{{ t('contests.liveNote') }}</p>

                  <ListRowSkeleton v-if="isLoadingStandings" :count="4" />
                  <EmptyState v-else-if="standingsFailed" variant="error" @retry="fetchStandings" />
                  <template v-else-if="standings">
                    <EmptyState v-if="standings.standings.length === 0" :message="t('contests.noStandings')" />
                    <div class="flex flex-col">
                      <ListRow
                        v-for="row in shownStandings"
                        :key="row.operatorId"
                        :title="`${row.rank}. ${row.callSign}`"
                        :fields="standingFields(row)"
                        :menu="standingMenu(row)"
                        :class="row.operatorId === myOperatorId ? 'bg-primary/10' : undefined"
                        clickable
                        @select="openBreakdown(row)"
                      >
                        <template v-if="row.operatorId === myOperatorId" #actions>
                          <Button as-child variant="outline" size="sm" class="relative z-10">
                            <RouterLink :to="`/operators/${row.operatorId}`">
                              {{ t('stats.myCard') }}
                              <ChevronRight class="size-4" />
                            </RouterLink>
                          </Button>
                        </template>
                      </ListRow>
                      <ListRow
                        v-if="showZeroRow"
                        :title="t('stats.contest.you')"
                        :fields="[{ label: t('list.field.points'), value: 0, numeric: true, priority: 1 }]"
                        class="bg-primary/10"
                      >
                        <template #actions>
                          <Button as-child variant="outline" size="sm">
                            <RouterLink :to="`/operators/${myOperatorId}`">
                              {{ t('stats.myCard') }}
                              <ChevronRight class="size-4" />
                            </RouterLink>
                          </Button>
                        </template>
                      </ListRow>
                    </div>
                    <div v-if="!showAllStandings && standings.standings.length > 5" class="flex justify-center pt-4">
                      <Button variant="outline" size="sm" @click="showAllStandings = true">{{ t('stats.contest.showAll') }}</Button>
                    </div>
                  </template>
                </section>
              </template>

              <template #mine>
                <section>
                  <SectionHeader as="h2" :title="t('stats.contest.counted')" />
                  <div v-if="isLoadingMyItems" class="space-y-2">
                    <Skeleton v-for="i in 3" :key="i" class="h-16 rounded-lg" />
                  </div>
                  <EmptyState v-else-if="myItemsFailed" compact variant="error" @retry="fetchMyItems" />
                  <EmptyState v-else-if="myItems.length === 0" compact :message="t('contests.noBreakdown')" />
                  <div v-else class="space-y-2">
                    <div v-for="(item, i) in myItems" :key="i" class="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
                      <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-x-2">
                          <span class="font-medium">{{ item.kind === 'net' ? t('contests.netItem') : t('contests.qsoItem') }}</span>
                          <span v-if="!item.counted" class="text-xs text-warning-strong">{{ t('contests.notCounted') }}</span>
                        </div>
                        <div class="text-xs text-muted-foreground mt-1">{{ breakdownLine(item) }}</div>
                      </div>
                      <Button v-if="item.netId && authStore.isVolunteer" as-child variant="outline" size="sm">
                        <RouterLink :to="`/nets/${item.netId}`">
                          {{ t('stats.activity.open') }}
                          <ChevronRight class="size-4" />
                        </RouterLink>
                      </Button>
                    </div>
                  </div>
                </section>
              </template>

              <template #rules>
                <Card as="section">
                  <dl class="space-y-4">
                    <div>
                      <dt class="text-xs text-muted-foreground">{{ t('stats.contest.ruleCounted') }}</dt>
                      <dd class="font-medium">{{ t(`contests.scoring.${contest.metric}.title`) }}</dd>
                      <dd class="text-sm text-muted-foreground">{{ t(`contests.scoring.${contest.metric}.rule`) }}</dd>
                    </div>
                    <div v-if="contest.rankCount || contest.thresholdValue">
                      <dt class="text-xs text-muted-foreground">{{ t('stats.contest.ruleAward') }}</dt>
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
                </Card>
              </template>
            </PageTabs>
          </div>

          <ContestSideColumn v-if="hasSide" :remaining="sideRemaining" :pending-qso-count="sidePending" />
        </div>
      </template>

      <!-- Room above the mobile bottom navigation -->
      <div class="pb-16 lg:pb-0" aria-hidden="true" />
    </div>

    <ContestSheet :open="isEditSheetOpen" :contest="contest" @update:open="isEditSheetOpen = $event" @saved="fetchContest()" />

    <DetailSheet
      :open="!!breakdownOperator"
      :title="breakdownOperator?.callSign ?? ''"
      :description="breakdownOperator?.operatorName ?? undefined"
      size="sm"
      body-class="space-y-2"
      @update:open="breakdownOperator = null"
    >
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
        <div class="text-xs text-muted-foreground mt-1">{{ breakdownLine(item) }}</div>
      </div>
      <template #footer="{ close }">
        <Button v-if="canOpenProfiles && breakdownOperator" as-child variant="outline">
          <RouterLink :to="`/operators/${breakdownOperator.operatorId}`">{{ t('operators.profile') }}</RouterLink>
        </Button>
        <Button variant="outline" @click="close">{{ t('common.close') }}</Button>
      </template>
    </DetailSheet>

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
