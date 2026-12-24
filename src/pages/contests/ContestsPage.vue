<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Plus } from 'lucide-vue-next'
import ContestSheet from '@/components/contests/ContestSheet.vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import {
  EmptyState,
  ListCountLine,
  ListRow,
  ListRowSkeleton,
  ListToolbar,
  LoadMoreButton,
  MobileFab,
  RowLinkButton,
  type ListRowStatus,
} from '@/components/shared'
import { Button } from '@/components/ui/button'
import { useAsyncStaleGuard, useFormat, useListQuery } from '@/composables'
import { useAuthStore } from '@/stores/auth'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { periodKeyFor, periodStartContaining } from '@/lib/contest-period'
import { facetOptions, withFacetCounts, type FilterOption, type ListFilter } from '@/lib/filters'
import { CONTEST_PERIOD_STATUS_TONE, isListException } from '@/lib/status-tones'
import type { ContestListResponse, ContestOrganizer, ContestPeriodStatus, ContestSummary } from '@/types/contest'
import type { Facets } from '@/types/facets'

const { t } = useI18n()
const { date } = useFormat()
const authStore = useAuthStore()

const { state, applied, params, set } = useListQuery(
  { status: 'active', branchId: '' },
  { allowed: { status: ['active', 'upcoming', 'past'] } },
)

const contests = ref<ContestSummary[]>([])
const organizers = ref<ContestOrganizer[]>([])
const facets = ref<Facets>({})
const total = ref(0)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const loadFailed = ref(false)
const pageNumber = ref(1)
const pageSize = 12
const showCreateSheet = ref(false)

const listGuard = useAsyncStaleGuard()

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

function organizerLabel(id: string): string {
  const organizer = organizers.value.find((o) => o.id === id)
  if (!organizer) return ''
  return organizer.isHeadquarters ? t('contests.headquarters') : organizer.name
}

function withSelectedFallback(options: FilterOption[], selectedValue: string): FilterOption[] {
  if (!selectedValue || options.some((o) => o.value === selectedValue)) return options
  return [...options, { value: selectedValue, label: organizerLabel(selectedValue) || selectedValue }]
}

const branchOptions = computed<FilterOption[]>(() => {
  const items = facets.value.branchId
    ? facetOptions(facets.value, 'branchId', (id) => organizerLabel(id) || id)
    : organizers.value.map((o) => ({
        value: o.id,
        label: o.isHeadquarters ? t('contests.headquarters') : o.name,
      }))
  return withSelectedFallback([{ value: '', label: t('list.all') }, ...items], state.branchId)
})

const filters = computed<ListFilter[]>(() => [
  {
    key: 'status',
    label: t('list.filter.status'),
    value: state.status,
    defaultValue: 'active',
    options: withFacetCounts(
      [
        { value: 'active', label: t('list.value.active') },
        { value: 'upcoming', label: t('list.value.upcoming') },
        { value: 'past', label: t('list.value.past') },
      ],
      facets.value,
      'status',
    ),
  },
  {
    key: 'branchId',
    label: t('list.filter.branch'),
    value: state.branchId,
    options: branchOptions.value,
  },
])

async function loadContests(append = false) {
  const token = append ? listGuard.beginAppend() : listGuard.beginReplace()
  if (append) {
    isLoadingMore.value = true
  } else {
    isLoading.value = true
    loadFailed.value = false
  }

  try {
    const query = new URLSearchParams({
      status: applied.value.status,
      pageNumber: String(pageNumber.value),
      pageSize: String(pageSize),
    })
    if (applied.value.branchId) query.set('branchId', applied.value.branchId)

    const res = await api.get<ContestListResponse>(`/contests?${query.toString()}`)
    if (!listGuard.isCurrent(token)) return

    if (append) {
      contests.value = [...contests.value, ...res.data]
    } else {
      contests.value = res.data
      facets.value = res.facets ?? {}
    }
    total.value = res.total
    organizers.value = res.organizers ?? []
  } catch (e) {
    if (!listGuard.isCurrent(token)) return
    if (append) {
      pageNumber.value -= 1
      toast.error(translateError((e as ApiError).message))
      return
    }
    contests.value = []
    facets.value = {}
    total.value = 0
    loadFailed.value = true
  } finally {
    if (listGuard.isCurrent(token)) {
      isLoading.value = false
      isLoadingMore.value = false
    }
  }
}

function loadMore() {
  if (isLoadingMore.value || !hasMore.value) return
  pageNumber.value += 1
  void loadContests(true)
}

function reloadFromStart() {
  pageNumber.value = 1
  void loadContests()
}

/**
 * The period a row shows. For a running recurring contest the list API returns the next,
 * not yet started period as the last one; the live period is the one containing now.
 */
function rowPeriod(c: ContestSummary): {
  key: string | null
  status: ContestPeriodStatus | null
  start: string | null
  end: string | null
} {
  const now = new Date()
  if (
    c.recurrence !== 'ONE_TIME' &&
    c.currentPeriodStatus === 'UPCOMING' &&
    !c.cancelledAt &&
    new Date(c.startsAt).getTime() <= now.getTime()
  ) {
    const start = periodStartContaining(c.recurrence, now)
    return {
      key: periodKeyFor(c.recurrence, start),
      status: 'OPEN',
      start: start.toISOString(),
      end: c.currentPeriodStart,
    }
  }
  return {
    key: c.currentPeriodKey,
    status: c.currentPeriodStatus,
    start: c.currentPeriodStart,
    end: c.currentPeriodEnd,
  }
}

function contestSubtitle(c: ContestSummary): string {
  const p = rowPeriod(c)
  const start = p.start ?? c.startsAt
  const end = p.end ?? c.endsAt
  const periodDates = start && end
    ? `${date(start, { utc: true })} – ${date(end, { utc: true })}`
    : start
      ? date(start, { utc: true })
      : ''
  return [c.organizerName, periodDates].filter(Boolean).join(' · ')
}

function contestStatus(c: ContestSummary): ListRowStatus[] {
  const p = rowPeriod(c)
  if (!p.status || !isListException('contestPeriod', p.status)) return []
  return [{ label: statusLabels.value[p.status], tone: CONTEST_PERIOD_STATUS_TONE[p.status] }]
}

watch(
  params,
  () => {
    reloadFromStart()
  },
  { immediate: true },
)
</script>

<template>
  <AppLayout :title="t('nav.contests')">
    <template v-if="canCreateContest" #actions>
      <Button variant="default" class="hidden lg:inline-flex" @click="showCreateSheet = true">
        <Plus class="size-4" />
        {{ t('contests.create') }}
      </Button>
    </template>

    <div class="space-y-4">

      <ListToolbar
        :filters="filters"
        :total="total"
        :entity="t('list.entity.contest')"
        @change="set"
      />

      <ListCountLine
        :shown="contests.length"
        :total="total"
        :entity="t('list.entity.contest')"
        :loading="isLoading"
      />

      <ListRowSkeleton v-if="isLoading" :count="6" />
      <EmptyState v-else-if="loadFailed" variant="error" @retry="reloadFromStart" />
      <EmptyState v-else-if="contests.length === 0" :message="t('contests.empty')" />
      <div v-else class="flex flex-col">
        <ListRow
          v-for="c in contests"
          :key="c.id"
          :title="c.name"
          :subtitle="contestSubtitle(c)"
          :status="contestStatus(c)"
        >
          <template #actions>
            <RowLinkButton :to="`/contests/${c.id}`" :label="t('list.p10.goToContest')" />
          </template>
        </ListRow>
      </div>

      <div v-if="hasMore && !isLoading && !loadFailed" class="pt-4 pb-16 lg:pb-0">
        <LoadMoreButton :loading="isLoadingMore" @load-more="loadMore" />
      </div>
    </div>

    <ContestSheet
      :open="showCreateSheet"
      :contest="null"
      :default-branch-id="state.branchId || undefined"
      @update:open="showCreateSheet = $event"
      @saved="reloadFromStart()"
    />

    <MobileFab v-if="canCreateContest" :label="t('contests.create')" @click="showCreateSheet = true" />
  </AppLayout>
</template>
