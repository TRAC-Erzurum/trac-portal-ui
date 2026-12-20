<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChevronDown, Plus, Trophy } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import AppLayout from '@/components/layout/AppLayout.vue'
import ContestSheet from '@/components/contests/ContestSheet.vue'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import type { ContestSummary, ContestOrganizer, ContestMetric, ContestRecurrence, ContestPeriodStatus } from '@/types/contest'

const { t, locale } = useI18n()
const authStore = useAuthStore()

type StatusTab = 'active' | 'upcoming' | 'past'

const statusTab = ref<StatusTab>('active')
const ALL_ORGANIZERS = 'all'
const organizerFilter = ref<string>(ALL_ORGANIZERS)
const contests = ref<ContestSummary[]>([])
const organizers = ref<ContestOrganizer[]>([])
const total = ref(0)
const isLoading = ref(false)
const isLoadingMore = ref(false)
const pageNumber = ref(1)
const pageSize = 12
const showCreateSheet = ref(false)

const hasMore = computed(() => contests.value.length < total.value)

const canCreateContest = computed(() => {
  if (authStore.isSuperAdmin || authStore.isHeadquartersLeader) return true
  const memberships = authStore.user?.branchMemberships ?? []
  return memberships.some(
    (m) => m.status === 'approved' && (m.role === 'admin' || m.role === 'president'),
  )
})

const metricLabels = computed<Record<ContestMetric, string>>(() => ({
  NET_PARTICIPATION: t('contests.metricNetParticipation'),
  NET_CONTROL: t('contests.metricNetControl'),
  CONFIRMED_QSO: t('contests.metricConfirmedQso'),
  UNIQUE_STATIONS: t('contests.metricUniqueStations'),
}))

const recurrenceLabels = computed<Record<ContestRecurrence, string>>(() => ({
  ONE_TIME: t('contests.recurrenceOneTime'),
  WEEKLY: t('contests.recurrenceWeekly'),
  MONTHLY: t('contests.recurrenceMonthly'),
  YEARLY: t('contests.recurrenceYearly'),
}))

const statusLabels = computed<Record<ContestPeriodStatus, string>>(() => ({
  UPCOMING: t('contests.periodUpcoming'),
  OPEN: t('contests.periodOpen'),
  GRACE: t('contests.periodGrace'),
  FINALIZED: t('contests.periodFinalized'),
  CANCELLED: t('contests.periodCancelled'),
}))

const statusBadgeClass: Record<ContestPeriodStatus, string> = {
  UPCOMING: 'bg-muted text-muted-foreground',
  OPEN: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400',
  GRACE: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400',
  FINALIZED: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400',
  CANCELLED: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400',
}

const loadContests = async () => {
  isLoading.value = true
  try {
    const params = new URLSearchParams({ status: statusTab.value, pageNumber: String(pageNumber.value), pageSize: String(pageSize) })
    if (organizerFilter.value !== ALL_ORGANIZERS) params.set('branchId', organizerFilter.value)
    const res = await api.get<{ data: ContestSummary[]; total: number; organizers: ContestOrganizer[] }>(`/contests?${params.toString()}`)
    contests.value = res.data
    total.value = res.total
    organizers.value = res.organizers ?? []
  } catch {
    contests.value = []
    total.value = 0
  } finally {
    isLoading.value = false
  }
}

const loadMore = async () => {
  if (isLoadingMore.value || !hasMore.value) return
  isLoadingMore.value = true
  try {
    pageNumber.value += 1
    const params = new URLSearchParams({ status: statusTab.value, pageNumber: String(pageNumber.value), pageSize: String(pageSize) })
    if (organizerFilter.value !== ALL_ORGANIZERS) params.set('branchId', organizerFilter.value)
    const res = await api.get<{ data: ContestSummary[]; total: number; organizers: ContestOrganizer[] }>(`/contests?${params.toString()}`)
    contests.value = [...contests.value, ...res.data]
    total.value = res.total
    organizers.value = res.organizers ?? []
  } catch {
    pageNumber.value -= 1
  } finally {
    isLoadingMore.value = false
  }
}

const applyFilter = () => {
  pageNumber.value = 1
  loadContests()
}

/** End of the contest's current period, derived from the period key (the list API only sends key and status). */
const periodEnd = (c: ContestSummary): string | null => {
  const key = c.currentPeriodKey
  if (!key) return null
  if (c.recurrence === 'ONE_TIME') return c.endsAt ?? null
  if (c.recurrence === 'YEARLY') return new Date(Date.UTC(Number(key) + 1, 0, 1)).toISOString()
  if (c.recurrence === 'MONTHLY') {
    const [y, m] = key.split('-').map(Number)
    return new Date(Date.UTC(y, m, 1)).toISOString()
  }
  const match = /^(\d{4})-W(\d{2})$/.exec(key)
  if (!match) return null
  const year = Number(match[1])
  const week = Number(match[2])
  const jan4 = new Date(Date.UTC(year, 0, 4))
  const mondayOfWeek1 = jan4.getTime() - ((jan4.getUTCDay() || 7) - 1) * 86400000
  return new Date(mondayOfWeek1 + week * 7 * 86400000).toISOString()
}

const timeLeft = (end?: string | null): string => {
  if (!end) return ""
  const ms = new Date(end).getTime() - Date.now()
  if (ms <= 0) return ""
  const days = Math.floor(ms / 86400000)
  const hours = Math.floor((ms % 86400000) / 3600000)
  if (days > 0) return `${days}d ${hours}h`
  const minutes = Math.floor((ms % 3600000) / 60000)
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${minutes}m`
}

onMounted(() => {
  loadContests()
})
</script>

<template>
  <AppLayout :title="t('nav.contests').toLocaleUpperCase(locale)">
    <div class="space-y-4">
      <div class="flex flex-col lg:flex-row lg:items-start lg:gap-4 gap-2 mb-4">
        <div class="w-full flex flex-col gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <Button
              v-for="tab in (['active', 'upcoming', 'past'] as const)"
              :key="tab"
              variant="outline"
              size="sm"
              :class="statusTab === tab ? 'border-primary text-primary' : ''"
              @click="statusTab = tab; applyFilter()"
            >
              {{ tab === 'active' ? t('contests.tabActive') : tab === 'upcoming' ? t('contests.tabUpcoming') : t('contests.tabPast') }}
            </Button>
            <Select v-model="organizerFilter" @update:model-value="applyFilter()">
              <SelectTrigger class="w-full sm:w-auto flex-1 min-w-[160px]">
                <SelectValue :placeholder="t('contests.allOrganizers')" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem :value="ALL_ORGANIZERS">
                  {{ t('contests.allOrganizers') }}
                </SelectItem>
                <SelectItem v-for="o in organizers" :key="o.id" :value="o.id">
                  {{ o.isHeadquarters ? t('contests.headquarters') : o.name }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div class="trac-top-actions">
          <Button v-if="canCreateContest" variant="outline" class="trac-page-action-btn" @click="showCreateSheet = true">
            <Plus class="h-4 w-4" />
            {{ t('contests.create') }}
          </Button>
        </div>
      </div>

      <p v-if="!isLoading" class="text-sm text-muted-foreground">
        {{ contests.length }}/{{ total }} {{ t('contests.nameEntity') }}
      </p>
      <Separator />

      <div v-if="isLoading" class="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div v-for="i in 6" :key="i" class="h-40 rounded-lg bg-muted animate-pulse" />
      </div>
      <div v-else-if="contests.length === 0" class="py-8 text-center">
        <p class="text-sm text-muted-foreground">{{ t('contests.empty') }}</p>
      </div>
      <div v-else class="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <RouterLink
          v-for="c in contests"
          :key="c.id"
          :to="`/contests/${c.id}`"
          class="rounded-lg border border-border/50 bg-background p-4 transition-colors hover:bg-muted/40"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <h3 class="font-medium truncate">{{ c.name }}</h3>
              <p class="text-sm text-muted-foreground mt-1">{{ c.organizerName }}</p>
            </div>
            <Trophy class="h-5 w-5 text-amber-500 dark:text-amber-400 shrink-0" aria-hidden="true" />
          </div>
          <div class="flex flex-wrap items-center gap-2 mt-3 text-xs text-muted-foreground">
            <span>{{ metricLabels[c.metric] }}</span>
            <span>·</span>
            <span>{{ recurrenceLabels[c.recurrence] }}</span>
          </div>
          <div class="flex flex-wrap items-center gap-2 mt-3">
            <span v-if="c.currentPeriodStatus" class="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium" :class="statusBadgeClass[c.currentPeriodStatus]">
              {{ statusLabels[c.currentPeriodStatus] }}
            </span>
            <span v-if="c.currentPeriodKey && c.currentPeriodKey !== 'once'" class="text-xs text-muted-foreground">{{ c.currentPeriodKey }}</span>
            <span v-if="c.currentPeriodStatus === 'OPEN' && timeLeft(periodEnd(c))" class="text-xs text-muted-foreground">
              {{ t('contests.timeLeft', { time: timeLeft(periodEnd(c)) }) }}
            </span>
          </div>
        </RouterLink>
      </div>

      <div v-if="hasMore && !isLoading" class="pt-4 pb-16 lg:pb-0">
        <Button variant="outline" class="trac-load-more-btn" :disabled="isLoadingMore" @click="loadMore">
          <ChevronDown v-if="!isLoadingMore" class="h-4 w-4 mr-2" />
          {{ isLoadingMore ? t('common.loading') : t('common.loadMore') }}
        </Button>
      </div>
    </div>

    <ContestSheet :open="showCreateSheet" :contest="null" @update:open="showCreateSheet = $event" @saved="applyFilter()" />
  </AppLayout>
</template>
