<script setup lang="ts">
import { filterChip } from '@/lib/filters'
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { CalendarRange, Plus, Radio } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import EditNetSchedulerSheet from '@/components/nets/EditNetSchedulerSheet.vue'
import SchedulerCard from '@/components/nets/SchedulerCard.vue'
import PastSchedulersSection from '@/components/nets/PastSchedulersSection.vue'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import AppLayout from '@/components/layout/AppLayout.vue'
import CreateNetSheet from '@/components/nets/CreateNetSheet.vue'
import {
  EmptyState,
  FilterBar,
  LoadMoreButton,
  MobileFab,
  NetCard,
  NetCardSkeleton,
  SearchInput,
  SectionHeader,
} from '@/components/shared'
import { useAsyncStaleGuard, usePersistedFilters } from '@/composables'
import { api, type ApiError } from '@/lib/api'
import { translateError } from '@/i18n'
import { toast } from 'vue-sonner'
import { useAuthStore } from '@/stores/auth'

interface Net {
  id: string
  name: string
  startedAt: string | null
  endedAt: string | null
  attendeeCount: number
  totalDurationMinutes?: number
  certificateTemplateId?: string | null
  callSign?: string | null
  branch?: {
    id: string
    name: string
    isHeadquarters?: boolean
  }
  branchCallSign?: {
    id: string
    callSign: string
    isDefault: boolean
  }
  scheduledAt?: string | null
  estimatedDurationMinutes?: number | null
}

interface Branch {
  id: string
  name: string
}

type NetStatus = 'all' | 'active' | 'pending' | 'completed' | 'cancelled'
type DateFilter = 'all' | 'week' | 'month' | '3months'
type BranchFilterValue = 'my-branches' | 'all' | `branch:${string}`

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const resolveBranchLabel = (net: Pick<Net, 'branch' | 'branchCallSign' | 'callSign'>) => {
  if (!net.branch) return ''
  const callSign = net.callSign ?? net.branchCallSign?.callSign
  if (callSign) {
    return `${callSign} · ${net.branch.name}`
  }
  return net.branch.name
}

const nets = ref<Net[]>([])
const total = ref(0)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const loadFailed = ref(false)
const search = ref('')
const statusFilter = ref<NetStatus>('all')
const dateFilter = ref<DateFilter>('all')
const branchFilter = ref<BranchFilterValue>('my-branches')
const availableBranches = ref<Branch[]>([])
const isLoadingBranches = ref(false)
const pageSize = 48
const hasMore = ref(true)
const showCreateSheet = ref(false)

const schedulers = ref<{ id: string; name: string; startDate: string; recurrence: string; branch?: { name?: string }; operator?: { callSign?: string } }[]>([])
const schedulersTotal = ref(0)
const isLoadingSchedulers = ref(false)
const isLoadingMoreSchedulers = ref(false)
const loadMoreSchedulersFailed = ref(false)
const schedulersFailed = ref(false)
const hasMoreSchedulers = ref(false)
const schedulerPageSize = 6
const selectedSchedulerId = ref<string | null>(null)
const isEditSchedulerSheetOpen = ref(false)
const schedulerRefreshKey = ref(0)

const netsListGuard = useAsyncStaleGuard()
const schedulersListGuard = useAsyncStaleGuard()

interface SchedulerResponse {
  data: typeof schedulers.value
  total: number
  limit: number
  offset: number
}

/** Branch and search filters shared by the active list and the past/paused section. */
const schedulerFilterQuery = computed(() => {
  const params = new URLSearchParams()
  if (branchFilter.value === 'all') {
    params.set('branchFilter', 'all')
  } else if (branchFilter.value === 'my-branches') {
    params.set('branchFilter', 'my-branches')
  } else {
    const branchId = selectedBranchId.value
    if (branchId) {
      params.set('branchFilter', 'branch')
      params.set('branchId', branchId)
    }
  }
  if (search.value?.trim()) params.set('search', search.value.trim())
  return params.toString()
})

/** Filter query as last applied by fetchSchedulers (search is debounced there). */
const appliedSchedulerQuery = ref('')

const fetchSchedulers = async (append = false) => {
  if (!canCreate.value) return
  const token = append ? schedulersListGuard.beginAppend() : schedulersListGuard.beginReplace()
  loadMoreSchedulersFailed.value = false
  if (append) {
    isLoadingMoreSchedulers.value = true
  } else {
    isLoadingSchedulers.value = true
    schedulersFailed.value = false
    appliedSchedulerQuery.value = schedulerFilterQuery.value
  }
  try {
    const offset = append ? schedulers.value.length : 0
    const params = new URLSearchParams(schedulerFilterQuery.value)
    params.set('status', 'active')
    params.set('limit', String(schedulerPageSize))
    params.set('offset', String(offset))
    const response = await api.get<SchedulerResponse | typeof schedulers.value>(
      `/net-schedulers?${params.toString()}`
    )
    if (!schedulersListGuard.isCurrent(token)) {
      return
    }
    const isPaginated = typeof response === 'object' && response !== null && 'data' in response
    if (isPaginated) {
      const res = response as SchedulerResponse
      schedulers.value = append ? [...schedulers.value, ...res.data] : res.data
      schedulersTotal.value = res.total
      hasMoreSchedulers.value = schedulers.value.length < res.total
    } else {
      const list = response as typeof schedulers.value
      schedulers.value = append ? [...schedulers.value, ...list] : list
      schedulersTotal.value = list.length
      hasMoreSchedulers.value = false
    }
  } catch {
    if (!schedulersListGuard.isCurrent(token)) {
      return
    }
    if (append) {
      loadMoreSchedulersFailed.value = true
      return
    }
    schedulers.value = []
    schedulersTotal.value = 0
    hasMoreSchedulers.value = false
    schedulersFailed.value = true
  } finally {
    if (schedulersListGuard.isCurrent(token)) {
      isLoadingSchedulers.value = false
      isLoadingMoreSchedulers.value = false
    }
  }
}

const loadMoreSchedulers = () => fetchSchedulers(true)

const openEditScheduler = (id: string) => {
  selectedSchedulerId.value = id
  isEditSchedulerSheetOpen.value = true
}

const handleSchedulerUpdated = () => {
  fetchSchedulers()
  schedulerRefreshKey.value += 1
}

const selectedBranchId = computed(() =>
  branchFilter.value.startsWith('branch:') ? branchFilter.value.slice('branch:'.length) : null,
)

let searchTimeout: ReturnType<typeof setTimeout> | null = null

const canCreate = computed(() => {
  return authStore.hasRole('member')
})

interface NetResponse {
  data: Net[]
  total: number
  limit: number
  offset: number
}

const loadBranches = async () => {
  isLoadingBranches.value = true
  try {
    const response = await api.get<Array<{ branch: Branch }>>('/users/me/branches')
    availableBranches.value = response.map(membership => membership.branch)
  } catch (error) {
    console.error('Failed to load branches:', error)
    availableBranches.value = []
  } finally {
    isLoadingBranches.value = false
  }
}

const fetchNets = async (append = false) => {
  const token = append ? netsListGuard.beginAppend() : netsListGuard.beginReplace()
  if (append) {
    isLoadingMore.value = true
  } else {
    isLoading.value = true
    loadFailed.value = false
  }

  try {
    const offset = append ? nets.value.length : 0
    const params = new URLSearchParams()
    
    if (search.value) params.set('search', search.value)
    if (statusFilter.value !== 'all') params.set('status', statusFilter.value)
    if (dateFilter.value !== 'all') params.set('dateFilter', dateFilter.value)
    if (branchFilter.value === 'all') {
      params.set('branchFilter', 'all')
    } else if (branchFilter.value === 'my-branches') {
      params.set('branchFilter', 'my-branches')
    } else {
      const branchId = selectedBranchId.value
      if (branchId) {
        params.set('branchFilter', 'selected')
        params.set('branchId', branchId)
      }
    }
    params.set('limit', String(pageSize))
    params.set('offset', String(offset))

    const response = await api.get<NetResponse>(`/net?${params.toString()}`)

    if (!netsListGuard.isCurrent(token)) {
      return
    }

    total.value = response.total

    if (append) {
      nets.value = [...nets.value, ...response.data]
    } else {
      nets.value = response.data
    }

    hasMore.value = nets.value.length < response.total
  } catch (error) {
    if (!netsListGuard.isCurrent(token)) {
      return
    }
    if (append) toast.error(translateError((error as ApiError).message))
    else {
      nets.value = []
      total.value = 0
      hasMore.value = false
      loadFailed.value = true
    }
  } finally {
    if (netsListGuard.isCurrent(token)) {
      isLoading.value = false
      isLoadingMore.value = false
    }
  }
}

const handleSearch = () => {
  if (searchTimeout) {
    clearTimeout(searchTimeout)
  }
  searchTimeout = setTimeout(() => {
    fetchNets()
    fetchSchedulers()
  }, 300)
}

const handleFilterChange = () => {
  fetchNets()
  fetchSchedulers()
}

const loadMore = () => {
  fetchNets(true)
}

const getNetStatus = (net: Net): 'active' | 'pending' | 'completed' | 'cancelled' => {
  if (net.endedAt && !net.startedAt) return 'cancelled'
  if (net.endedAt) return 'completed'
  if (net.startedAt) return 'active'
  return 'pending'
}

const handleNetCreated = () => {
  fetchNets()
  fetchSchedulers()
}

usePersistedFilters('nets', { search, statusFilter, dateFilter, branchFilter })

let syncingToUrl = false
function syncFiltersToUrl() {
  syncingToUrl = true
  const q: Record<string, string> = {}
  if (search.value) q.search = search.value
  if (statusFilter.value !== 'all') q.status = statusFilter.value
  if (dateFilter.value !== 'all') q.dateFilter = dateFilter.value
  if (branchFilter.value === 'my-branches' || branchFilter.value === 'all') {
    q.branchFilter = branchFilter.value
  } else {
    const branchId = selectedBranchId.value
    if (branchId) {
      q.branchFilter = 'selected'
      q.branchId = branchId
    }
  }
  router.replace({ path: route.path, query: q })
}

function applyFiltersFromUrl() {
  const q = route.query
  if (typeof q.search === 'string') search.value = q.search
  if (q.status === 'active' || q.status === 'pending' || q.status === 'completed' || q.status === 'cancelled') statusFilter.value = q.status
  if (q.dateFilter === 'week' || q.dateFilter === 'month' || q.dateFilter === '3months') dateFilter.value = q.dateFilter
  if (q.branchFilter === 'my-branches' || q.branchFilter === 'all') {
    branchFilter.value = q.branchFilter
  } else if (q.branchFilter === 'selected' && typeof q.branchId === 'string') {
    branchFilter.value = `branch:${q.branchId}`
  }
}

watch(search, handleSearch)
watch([statusFilter, dateFilter, branchFilter], () => {
  handleFilterChange()
  syncFiltersToUrl()
})
watch(
  () => route.query,
  () => {
    if (syncingToUrl) {
      syncingToUrl = false
      return
    }
    applyFiltersFromUrl()
    fetchNets()
    fetchSchedulers()
  },
  { deep: true }
)

watch([branchFilter, selectedBranchId], () => {
  fetchSchedulers()
})

// `?create=1` (command palette) opens the create sheet, also when already on this page.
const pagePath = route.path
watch(
  () => route.query.create,
  (create) => {
    if (create !== '1' || route.path !== pagePath) return
    if (canCreate.value) showCreateSheet.value = true
    const query = { ...route.query }
    delete query.create
    router.replace({ path: route.path, query })
  },
  { immediate: true }
)

onMounted(async () => {
  await loadBranches()
  applyFiltersFromUrl()
  fetchNets()
  fetchSchedulers()
})

const dateFilterLabels = {
  all: 'nets.dateAll',
  week: 'nets.dateWeek',
  month: 'nets.dateMonth',
  '3months': 'nets.date3Months',
} as const
const branchFilterLabel = (value: string) =>
  value === 'all'
    ? t('nets.branchFilterAll')
    : (availableBranches.value.find((b) => `branch:${b.id}` === value)?.name ?? '')
const activeFilters = computed(() => [
  ...filterChip('status', statusFilter, 'all', (v) => t(`nets.filter${v.charAt(0).toUpperCase()}${v.slice(1)}`)),
  ...filterChip('date', dateFilter, 'all', (v) => t(dateFilterLabels[v])),
  ...filterChip('branch', branchFilter, 'my-branches', branchFilterLabel),
])
</script>

<template>
  <AppLayout :title="t('nav.nets')">
    <template #actions>
      <Button v-if="canCreate" variant="default" class="hidden lg:inline-flex" @click="showCreateSheet = true">
        <Plus class="size-4" />
        {{ t('nets.createNet') }}
      </Button>
    </template>

    <div class="space-y-4">
      <FilterBar :filters="activeFilters">
        <template #search>
          <SearchInput v-model="search" :placeholder="t('nets.searchPlaceholder')" />
        </template>
        <Select v-model="statusFilter">
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{{ t('nets.filterAll') }}</SelectItem>
            <SelectItem value="active">{{ t('nets.filterActive') }}</SelectItem>
            <SelectItem value="pending">{{ t('nets.filterPending') }}</SelectItem>
            <SelectItem value="completed">{{ t('nets.filterCompleted') }}</SelectItem>
            <SelectItem value="cancelled">{{ t('nets.filterCancelled') }}</SelectItem>
          </SelectContent>
        </Select>
        <Select v-model="dateFilter">
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{{ t('nets.dateAll') }}</SelectItem>
            <SelectItem value="week">{{ t('nets.dateWeek') }}</SelectItem>
            <SelectItem value="month">{{ t('nets.dateMonth') }}</SelectItem>
            <SelectItem value="3months">{{ t('nets.date3Months') }}</SelectItem>
          </SelectContent>
        </Select>
        <Select v-model="branchFilter" :disabled="isLoadingBranches">
          <SelectTrigger>
            <SelectValue :placeholder="t('nets.branchFilter')" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="my-branches">{{ t('nets.branchFilterMyBranches') }}</SelectItem>
            <SelectItem value="all">{{ t('nets.branchFilterAll') }}</SelectItem>
            <SelectItem
              v-for="branch in availableBranches"
              :key="branch.id"
              :value="`branch:${branch.id}`"
            >
              {{ branch.name }}
            </SelectItem>
          </SelectContent>
        </Select>
      </FilterBar>

      <template v-if="canCreate">
        <Separator class="my-8" />

        <!-- Schedulers first (same order as Branch detail: schedules then nets) -->
        <section aria-labelledby="nets-schedulers-heading">
          <div class="mb-4">
            <SectionHeader
              heading-id="nets-schedulers-heading"
              :icon="CalendarRange"
              :title="t('scheduler.title')"
              class="mb-0"
            />
            <p class="text-xs text-muted-foreground mt-1">{{ t('scheduler.sectionSubtitle') }}</p>
          </div>
          <div v-if="isLoadingSchedulers" class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
            <Skeleton v-for="i in 3" :key="i" class="h-32 rounded-lg" />
          </div>
          <EmptyState v-else-if="schedulersFailed" compact variant="error" @retry="fetchSchedulers()" />
          <EmptyState v-else-if="schedulers.length === 0" compact :message="t('common.noResults')" />
          <div v-else class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
            <SchedulerCard
              v-for="s in schedulers"
              :key="s.id"
              :scheduler="s"
              :show-edit-button="canCreate"
              @edit="openEditScheduler"
              @updated="handleSchedulerUpdated"
            />
          </div>
          <div v-if="!isLoadingSchedulers" class="flex flex-wrap items-center justify-between gap-2 pt-4 pb-4">
            <p v-if="schedulersTotal > 0 || schedulers.length > 0" class="text-sm text-muted-foreground order-2 lg:order-1">
              {{ schedulers.length }}/{{ schedulersTotal }} {{ t('scheduler.name') }}
            </p>
            <div v-if="hasMoreSchedulers && !isLoadingSchedulers" class="order-1 lg:order-2 w-full lg:w-auto">
              <LoadMoreButton :loading="isLoadingMoreSchedulers" :failed="loadMoreSchedulersFailed" @load-more="loadMoreSchedulers" />
            </div>
          </div>
          <PastSchedulersSection
            :query="appliedSchedulerQuery"
            :refresh-key="schedulerRefreshKey"
            :show-edit-button="canCreate"
            @edit="openEditScheduler"
            @updated="handleSchedulerUpdated"
          />
        </section>

        <Separator class="my-8" />
      </template>

      <!-- Nets (sessions) second -->
      <section aria-labelledby="nets-sessions-heading">
        <div class="mb-4">
          <SectionHeader heading-id="nets-sessions-heading" :icon="Radio" :title="t('nets.nets')" class="mb-0" />
          <p class="text-xs text-muted-foreground mt-1">{{ t('nets.sessionsSectionSubtitle') }}</p>
        </div>
        <div v-if="isLoading" class="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <NetCardSkeleton v-for="i in pageSize" :key="i" />
        </div>
        <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchNets()" />
        <EmptyState v-else-if="nets.length === 0" :message="t('nets.noResults')" />
        <div v-else class="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <NetCard
            v-for="net in nets"
            :key="net.id"
            :id="net.id"
            :name="net.name"
            :status="getNetStatus(net)"
            :attendee-count="net.attendeeCount"
            :duration-minutes="net.totalDurationMinutes"
            :started-at="net.startedAt"
            :ended-at="net.endedAt"
            :scheduled-at="net.scheduledAt"
            :estimated-duration-minutes="net.estimatedDurationMinutes"
            :branch-label="resolveBranchLabel(net)"
            :has-certificate="!!net.certificateTemplateId"
          />
        </div>
        <div v-if="!isLoading && !loadFailed" class="flex flex-wrap items-center justify-between gap-2 pt-4 pb-4">
          <p v-if="total > 0 || nets.length > 0" class="text-sm text-muted-foreground order-2 lg:order-1">
            {{ nets.length }}/{{ total }} {{ t('nets.name') }}
          </p>
          <div v-if="hasMore && !isLoading" class="order-1 lg:order-2 w-full lg:w-auto">
            <LoadMoreButton :loading="isLoadingMore" @load-more="loadMore" />
          </div>
        </div>
      </section>

      <div class="pb-16 lg:pb-0" aria-hidden="true" />
    </div>

    <CreateNetSheet
      :open="showCreateSheet"
      :default-branch-id="selectedBranchId ?? undefined"
      @update:open="(v) => { showCreateSheet = v; if (!v) handleNetCreated() }"
      @created="handleNetCreated"
    />

    <EditNetSchedulerSheet
      :open="isEditSchedulerSheetOpen"
      :scheduler-id="selectedSchedulerId"
      @update:open="(v) => { isEditSchedulerSheetOpen = v; if (!v) handleSchedulerUpdated() }"
      @updated="handleSchedulerUpdated"
    />

    <MobileFab v-if="canCreate" :label="t('nets.createNet')" @click="showCreateSheet = true" />
  </AppLayout>
</template>
