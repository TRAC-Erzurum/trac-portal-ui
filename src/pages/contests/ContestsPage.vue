<script setup lang="ts">
import { filterChip } from '@/lib/filters'
import { ref, computed, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormat } from '@/composables'
import { Plus, Trophy } from 'lucide-vue-next'
import { EmptyState, FilterBar, LoadMoreButton, MobileFab, SectionHeader, StatusBadge } from '@/components/shared'
import SegmentedControl from '@/components/shared/SegmentedControl.vue'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import AppLayout from '@/components/layout/AppLayout.vue'
import ContestSheet from '@/components/contests/ContestSheet.vue'
import ContestCardSkeleton from '@/components/contests/ContestCardSkeleton.vue'
import { api, type ApiError } from '@/lib/api'
import { translateError } from '@/i18n'
import { toast } from 'vue-sonner'
import { useAuthStore } from '@/stores/auth'
import { contestRecurrenceLabel } from '@/constants/contest'
import { contestPeriodLabel, periodKeyFor, periodStartContaining } from '@/lib/contest-period'
import { CONTEST_PERIOD_STATUS_TONE } from '@/lib/status-tones'
import type { ContestSummary, ContestOrganizer, ContestPeriodStatus } from '@/types/contest'
import { Card } from '@/components/ui/card'

const { t, locale } = useI18n()
const { monthYear } = useFormat()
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
const loadFailed = ref(false)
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


const statusLabels = computed<Record<ContestPeriodStatus, string>>(() => ({
  UPCOMING: t('contests.periodUpcoming'),
  OPEN: t('contests.periodOpen'),
  GRACE: t('contests.periodGrace'),
  FINALIZED: t('contests.periodFinalized'),
  CANCELLED: t('contests.periodCancelled'),
}))

const loadContests = async () => {
  isLoading.value = true
  loadFailed.value = false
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
    loadFailed.value = true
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
  } catch (e) {
    pageNumber.value -= 1
    toast.error(translateError((e as ApiError).message))
  } finally {
    isLoadingMore.value = false
  }
}

const applyFilter = () => {
  pageNumber.value = 1
  loadContests()
}

/**
 * The period a card shows. For a running recurring contest the list API returns the next,
 * not yet started period as the last one; the live period is the one containing now.
 */
const cardPeriod = (c: ContestSummary): { key: string | null; status: ContestPeriodStatus | null; end: string | null } => {
  const now = new Date()
  if (
    c.recurrence !== 'ONE_TIME' &&
    c.currentPeriodStatus === 'UPCOMING' &&
    !c.cancelledAt &&
    new Date(c.startsAt).getTime() <= now.getTime()
  ) {
    const start = periodStartContaining(c.recurrence, now)
    return { key: periodKeyFor(c.recurrence, start), status: 'OPEN', end: c.currentPeriodStart }
  }
  return { key: c.currentPeriodKey, status: c.currentPeriodStatus, end: c.currentPeriodEnd }
}

const timeLeft = (end?: string | null): string => {
  if (!end) return ""
  const ms = new Date(end).getTime() - Date.now()
  if (ms <= 0) return ""
  const days = Math.floor(ms / 86400000)
  const hours = Math.floor((ms % 86400000) / 3600000)
  if (days > 0) return t('contests.durationDaysHours', { days, hours })
  const minutes = Math.floor((ms % 3600000) / 60000)
  if (hours > 0) return t('contests.durationHoursMinutes', { hours, minutes })
  return t('contests.durationMinutes', { minutes })
}

watch([statusTab, organizerFilter], applyFilter)

onMounted(() => {
  loadContests()
})

const organizerName = (id: string) => {
  const organizer = organizers.value.find((o) => o.id === id)
  if (!organizer) return ''
  return organizer.isHeadquarters ? t('contests.headquarters') : organizer.name
}
const activeFilters = computed(() => [
  ...filterChip('status', statusTab, 'active', (v) => t(v === 'past' ? 'contests.tabPast' : 'contests.tabUpcoming')),
  ...filterChip('organizer', organizerFilter, ALL_ORGANIZERS, organizerName),
])
</script>

<template>
  <AppLayout :title="t('nav.contests')">
    <div class="space-y-4">
      <FilterBar :filters="activeFilters">
        <SegmentedControl
          :model-value="statusTab"
          :options="[
            { value: 'active', label: t('contests.tabActive') },
            { value: 'upcoming', label: t('contests.tabUpcoming') },
            { value: 'past', label: t('contests.tabPast') },
          ]"
          :aria-label="t('contests.tabsAria')"
          @update:model-value="(v) => (statusTab = v)"
        />
        <Select v-model="organizerFilter">
          <SelectTrigger>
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
        <template v-if="canCreateContest" #actions>
          <Button variant="default" class="hidden lg:inline-flex" @click="showCreateSheet = true">
            <Plus class="size-4" />
            {{ t('contests.create') }}
          </Button>
        </template>
      </FilterBar>

      <p v-if="!isLoading && !loadFailed" class="text-sm text-muted-foreground">
        {{ contests.length }}/{{ total }} {{ t('contests.nameEntity') }}
      </p>
      <Separator />

      <div v-if="isLoading" class="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <ContestCardSkeleton v-for="i in pageSize" :key="i" />
      </div>
      <EmptyState v-else-if="loadFailed" variant="error" @retry="loadContests" />
      <EmptyState v-else-if="contests.length === 0" :message="t('contests.empty')" />
      <div v-else class="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <Card as="RouterLink" interactive
          v-for="c in contests"
          :key="c.id"
          :to="`/contests/${c.id}`"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <SectionHeader :title="c.name" class="mb-0" />
              <p class="text-sm text-muted-foreground mt-1">{{ c.organizerName }}</p>
            </div>
            <Trophy class="size-5 text-warning shrink-0" aria-hidden="true" />
          </div>
          <div class="flex flex-wrap items-center gap-2 mt-3 text-xs text-muted-foreground">
            <span>{{ t(`contests.scoring.${c.metric}.title`) }}</span>
            <span>·</span>
            <span>{{ contestRecurrenceLabel(c.recurrence, t) }}</span>
          </div>
          <div v-for="p in [cardPeriod(c)]" :key="p.key ?? 'none'" class="flex flex-wrap items-center gap-2 mt-3">
            <StatusBadge v-if="p.status" :tone="CONTEST_PERIOD_STATUS_TONE[p.status]">{{ statusLabels[p.status] }}</StatusBadge>
            <span v-if="p.key && p.key !== 'once'" class="text-xs text-muted-foreground">{{ contestPeriodLabel(p.key, t, (d) => monthYear(d, { utc: true })) }}</span>
            <span v-if="p.status === 'OPEN' && timeLeft(p.end)" class="text-xs text-muted-foreground">
              {{ t('contests.timeLeft', { time: timeLeft(p.end) }) }}
            </span>
          </div>
        </Card>
      </div>

      <div v-if="hasMore && !isLoading" class="pt-4">
        <LoadMoreButton :loading="isLoadingMore" @load-more="loadMore" />
      </div>

      <!-- Room above the mobile bottom navigation -->
      <div class="pb-16 lg:pb-0" aria-hidden="true" />
    </div>

    <ContestSheet
      :open="showCreateSheet"
      :contest="null"
      :default-branch-id="organizerFilter !== ALL_ORGANIZERS ? organizerFilter : undefined"
      @update:open="showCreateSheet = $event" @saved="applyFilter()" />

    <MobileFab v-if="canCreateContest" :label="t('contests.create')" @click="showCreateSheet = true" />
  </AppLayout>
</template>
