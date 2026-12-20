<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Building2, CalendarClock, Medal, Pencil, Target, Trash2, Trophy, X, XCircle } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import AppLayout from '@/components/layout/AppLayout.vue'
import ContestSheet from '@/components/contests/ContestSheet.vue'
import { translateError } from '@/i18n'
import { formatDateTime } from '@/lib/formatters'
import { contestGraceLabel, contestRecurrenceLabel } from '@/constants/contest'
import { contestPeriodLabel } from '@/lib/contest-period'
import { api, type ApiError } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import type { ContestDetail, ContestPeriod, StandingsResponse, StandingRow, BreakdownItem, ContestPeriodStatus } from '@/types/contest'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const contest = ref<ContestDetail | null>(null)
const selectedPeriodKey = ref<string>("")
const standings = ref<StandingsResponse | null>(null)
const isLoading = ref(false)
const isLoadingStandings = ref(false)

const breakdownOperator = ref<StandingRow | null>(null)
const breakdownItems = ref<BreakdownItem[]>([])
const isLoadingBreakdown = ref(false)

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

const periodStatusClass: Record<ContestPeriodStatus, string> = {
  UPCOMING: 'bg-muted text-muted-foreground',
  OPEN: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400',
  GRACE: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400',
  FINALIZED: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400',
  CANCELLED: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400',
}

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
  isLoading.value = true
  try {
    contest.value = await api.get<ContestDetail>(`/contests/${route.params.id}`)
    if (contest.value.periods.length > 0 && !selectedPeriodKey.value) {
      selectedPeriodKey.value = periods.value.find((p) => p.status === 'OPEN' || p.status === 'GRACE')?.key ?? periods.value[0].key
    }
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isLoading.value = false
  }
}

const fetchStandings = async () => {
  if (!selectedPeriodKey.value) return
  isLoadingStandings.value = true
  try {
    standings.value = await api.get<StandingsResponse>(`/contests/${route.params.id}/periods/${selectedPeriodKey.value}/standings`)
  } catch (e) {
    standings.value = null
    toast.error(translateError((e as ApiError).message))
  } finally {
    isLoadingStandings.value = false
  }
}

watch(selectedPeriodKey, () => fetchStandings())

const openBreakdown = async (row: StandingRow) => {
  breakdownOperator.value = row
  isLoadingBreakdown.value = true
  try {
    breakdownItems.value = await api.get<BreakdownItem[]>(`/contests/${route.params.id}/periods/${selectedPeriodKey.value}/participants/${row.operatorId}`)
  } catch (e) {
    breakdownItems.value = []
    toast.error(translateError((e as ApiError).message))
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

onMounted(() => fetchContest())
</script>

<template>
  <AppLayout :title="contest?.name ?? t('nav.contests')" :breadcrumb-label="contest?.name ?? undefined">
    <div class="space-y-6">
      <div v-if="isLoading" class="space-y-3">
        <div class="h-6 w-1/3 rounded bg-muted animate-pulse" />
        <div class="h-40 rounded-lg bg-muted animate-pulse" />
      </div>

      <template v-else-if="contest">
        <div class="flex flex-col sm:flex-row gap-4 sm:gap-6">
          <div class="flex justify-center sm:justify-start shrink-0">
            <div class="h-24 w-24 rounded-lg border border-border bg-muted/30 flex items-center justify-center">
              <Trophy class="h-12 w-12 text-amber-500 dark:text-amber-400" aria-hidden="true" />
            </div>
          </div>
          <div class="flex-1 min-w-0 space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span class="flex items-center gap-2">
                  <Building2 class="h-4 w-4 shrink-0" aria-hidden="true" />
                  {{ contest.organizer.isHeadquarters ? t('contests.headquarters') : contest.organizer.name }}
                </span>
                <span class="flex items-center gap-2">
                  <CalendarClock class="h-4 w-4 shrink-0" aria-hidden="true" />
                  {{ scheduleSummary }}
                </span>
                <span v-if="contest.cancelledAt" class="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium" :class="periodStatusClass.CANCELLED">
                  {{ t('contests.periodCancelled') }}
                </span>
              </div>
              <div v-if="contest.canManage" class="flex flex-wrap items-center gap-2 shrink-0">
                <Button variant="outline" size="sm" @click="isEditSheetOpen = true">
                  <Pencil class="h-4 w-4" />
                  {{ t('contests.edit') }}
                </Button>
                <Button v-if="!contest.cancelledAt" variant="outline" size="sm" @click="showCancelDialog = true">
                  <XCircle class="h-4 w-4" />
                  {{ t('contests.cancel') }}
                </Button>
                <Button v-if="canDelete" variant="outline" size="sm" class="trac-btn-destructive-outlined" @click="showDeleteDialog = true">
                  <Trash2 class="h-4 w-4" />
                  {{ t('contests.delete') }}
                </Button>
              </div>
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
          <div class="flex items-center justify-between gap-2 mb-4">
            <h3 class="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Trophy class="h-4 w-4" aria-hidden="true" />
              {{ t('contests.standings') }}
            </h3>
            <Select v-if="periods.length > 1" v-model="selectedPeriodKey">
              <SelectTrigger class="w-auto min-w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem v-for="p in periods" :key="p.key" :value="p.key">{{ periodLabel(p) }} · {{ periodStatusLabels[p.status] }}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div v-if="currentPeriod" class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mb-3">
            <span class="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium" :class="periodStatusClass[currentPeriod.status]">{{ periodStatusLabels[currentPeriod.status] }}</span>
            <span>{{ formatDateTime(currentPeriod.start, locale) }} – {{ formatDateTime(currentPeriod.end, locale) }}</span>
            <span v-if="currentPeriod.status === 'GRACE'">{{ t('contests.finalizesAt', { time: formatDateTime(currentPeriod.finalizesAt, locale) }) }}</span>
          </div>

          <p v-if="currentPeriod?.status === 'UPCOMING'" class="py-8 text-center text-sm text-muted-foreground">{{ t('contests.notStarted') }}</p>
          <p v-else-if="currentPeriod && (currentPeriod.status === 'OPEN' || currentPeriod.status === 'GRACE')" class="text-xs text-muted-foreground mb-3">{{ t('contests.liveNote') }}</p>

          <div v-if="isLoadingStandings" class="space-y-2">
            <div v-for="i in 4" :key="i" class="h-10 rounded bg-muted animate-pulse" />
          </div>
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
                    <span v-for="a in row.awards" :key="a" class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium bg-muted text-muted-foreground mr-1">
                      <Medal v-if="a === 'RANK'" class="h-3 w-3" aria-hidden="true" />
                      <Target v-else class="h-3 w-3" aria-hidden="true" />
                      {{ a === 'RANK' ? t('contests.awardTypeRank') : t('contests.awardTypeThreshold') }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else-if="standings && currentPeriod?.status !== 'UPCOMING'" class="py-8 text-center text-sm text-muted-foreground">{{ t('contests.noStandings') }}</p>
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
          <p v-if="isLoadingBreakdown" class="text-sm text-muted-foreground">{{ t('common.loading') }}</p>
          <p v-else-if="breakdownItems.length === 0" class="text-sm text-muted-foreground">{{ t('contests.noBreakdown') }}</p>
          <div v-for="(item, i) in breakdownItems" :key="i" class="rounded border border-border/50 p-3 text-sm">
            <div class="flex items-center justify-between gap-2">
              <span class="font-medium">{{ item.kind === 'net' ? t('contests.netItem') : t('contests.qsoItem') }}</span>
              <span v-if="!item.counted" class="text-xs text-amber-600 dark:text-amber-400">{{ t('contests.notCounted') }}</span>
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

    <Dialog :open="showCancelDialog" @update:open="showCancelDialog = $event">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ t('contests.cancelConfirmTitle') }}</DialogTitle>
          <DialogDescription>{{ t('contests.cancelConfirm') }}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" :disabled="isBusy" @click="showCancelDialog = false">
            <X class="h-4 w-4" />
            {{ t('common.cancel') }}
          </Button>
          <Button variant="outline" class="trac-btn-destructive-outlined" :disabled="isBusy" @click="cancelContest">
            <XCircle class="h-4 w-4" />
            {{ isBusy ? t('common.loading') : t('contests.cancel') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog :open="showDeleteDialog" @update:open="showDeleteDialog = $event">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ t('contests.deleteConfirmTitle') }}</DialogTitle>
          <DialogDescription>{{ t('contests.deleteConfirm') }}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" :disabled="isBusy" @click="showDeleteDialog = false">
            <X class="h-4 w-4" />
            {{ t('common.cancel') }}
          </Button>
          <Button variant="outline" class="trac-btn-destructive-outlined" :disabled="isBusy" @click="deleteContest">
            <Trash2 class="h-4 w-4" />
            {{ isBusy ? t('common.loading') : t('contests.delete') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </AppLayout>
</template>
