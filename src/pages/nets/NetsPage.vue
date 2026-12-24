<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { CalendarRange, Plus, Radio } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import AppLayout from '@/components/layout/AppLayout.vue'
import { EmptyState, ListCountLine, ListGroupHeader, ListRowSkeleton, ListToolbar, LoadMoreButton, MobileFab, SectionHeader } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import CreateNetSheet from '@/components/nets/CreateNetSheet.vue'
import EditNetSchedulerSheet from '@/components/nets/EditNetSchedulerSheet.vue'
import PastSchedulersSection from '@/components/nets/PastSchedulersSection.vue'
import NetRow from '@/components/nets/NetRow.vue'
import SchedulerRow from '@/components/nets/SchedulerRow.vue'
import { useFormat, useListQuery } from '@/composables'
import { api, type ApiError } from '@/lib/api'
import { translateError } from '@/i18n'
import { facetCount, groupConsecutive, withFacetCounts } from '@/lib/filters'
import { useAuthStore } from '@/stores/auth'
import { NET_STATUS_TONE } from '@/lib/status-tones'
import type { NetStatus } from '@/types/net'
import type { NetSchedulerStatus } from '@/types/net-scheduler'
import type { FacetedList } from '@/types/facets'

interface Net {
  id: string; name: string; startedAt: string | null; endedAt: string | null; scheduledAt?: string | null; createdAt?: string
  attendeeCount: number; operatorCallSign?: string | null; operator?: { callSign?: string } | null
  callSign?: string | null; branch?: { id: string; name: string; isHeadquarters?: boolean }; branchCallSign?: { callSign: string; isDefault: boolean }
}
interface Branch { id: string; name: string }
interface Scheduler {
  id: string; name: string; startDate: string; recurrence: string; scheduledTime?: string; status?: NetSchedulerStatus
  branch?: { name?: string } | null; branchCallSign?: { callSign?: string } | null; operator?: { callSign?: string } | null
}
interface SchedulerResponse { data: Scheduler[]; total: number; limit: number; offset: number }
const { t } = useI18n()
const format = useFormat()
const authStore = useAuthStore()
const route = useRoute()
const router = useRouter()
const canCreate = computed(() => authStore.hasRole('member'))
const pageSize = 48
const schedulerPageSize = 6
const nets = ref<Net[]>([])
const total = ref(0)
const facets = ref<FacetedList<Net>['facets']>()
const page = ref(1)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const loadFailed = ref(false)
const showCreateSheet = ref(false)
const availableBranches = ref<Branch[]>([])
const schedulers = ref<Scheduler[]>([])
const schedulersTotal = ref(0)
const isLoadingSchedulers = ref(false)
const schedulerLoadFailed = ref(false)
const schedulerPage = ref(0)
const isLoadingMoreSchedulers = ref(false)
const hasMoreSchedulers = computed(() => schedulers.value.length < schedulersTotal.value)
const selectedSchedulerId = ref<string | null>(null)
const isEditSchedulerSheetOpen = ref(false)
const schedulerRefreshKey = ref(0)
// "My branches" needs an approved membership; super admins and users without one start at "all".
const hasMyBranches = !authStore.isSuperAdmin && !!authStore.user?.branchMemberships?.some((membership) => membership.status === 'approved')
const defaultBranchFilter: string = hasMyBranches ? 'my-branches' : 'all'
const query = useListQuery({ search: '', status: '', dateFilter: '', branchFilter: defaultBranchFilter, branchId: '', sort: 'newest' }, {
  allowed: { status: ['', 'active', 'pending', 'completed', 'cancelled'], dateFilter: ['', 'week', 'month', '3months'], branchFilter: hasMyBranches ? ['all', 'my-branches', 'selected'] : ['all', 'selected'], sort: ['newest', 'oldest', 'name', 'attendees'] },
})
const hasMore = computed(() => nets.value.length < total.value)
const sortOptions = [
  { value: 'newest', label: t('list.sortBy.newest') }, { value: 'oldest', label: t('list.sortBy.oldest') },
  { value: 'name', label: t('list.sortBy.name') }, { value: 'attendees', label: t('list.sortBy.attendees') },
]
const branchFilterOptions = computed(() => [
  ...(hasMyBranches ? [{ value: 'my-branches', label: t('nets.branchFilterMyBranches') }] : []), { value: 'all', label: t('nets.branchFilterAll') },
  ...availableBranches.value.map((branch) => ({ value: `branch:${branch.id}`, label: branch.name })),
])
const toolbarFilters = computed(() => [
  { key: 'status', label: t('list.filter.status'), value: query.state.status, options: withFacetCounts([
    { value: '', label: t('list.all') }, ...(['active', 'pending', 'completed', 'cancelled'] as const).map((value) => ({ value, label: t(`nets.status${value[0]!.toUpperCase()}${value.slice(1)}`) })),
  ], facets.value, 'status') },
  { key: 'dateFilter', label: t('list.filter.date'), value: query.state.dateFilter, options: withFacetCounts([
    { value: '', label: t('nets.dateAll') }, { value: 'week', label: t('nets.dateWeek') }, { value: 'month', label: t('nets.dateMonth') }, { value: '3months', label: t('nets.date3Months') },
  ], facets.value, 'dateFilter') },
  { key: 'branchFilter', label: t('list.filter.branch'), value: query.state.branchFilter === 'selected' ? `branch:${query.state.branchId}` : query.state.branchFilter, defaultValue: defaultBranchFilter, collapses: true, options: branchFilterOptions.value },
])
const activeCount = computed(() => facetCount(facets.value, 'status', 'active'))
const shortcut = computed(() => ({ key: 'status', value: 'active', current: query.state.status, count: activeCount.value, label: t('list.p4.activeShortcut', { count: activeCount.value }), tone: NET_STATUS_TONE.active }))
const groups = computed(() => groupConsecutive(nets.value, (net) => (net.scheduledAt || net.startedAt || net.createdAt || '').slice(0, 7)))
const schedulerPastQuery = computed(() => {
  const applied = query.applied.value
  const params = new URLSearchParams()
  params.set('branchFilter', applied.branchFilter === 'selected' ? 'branch' : applied.branchFilter)
  if (applied.branchFilter === 'selected' && applied.branchId) params.set('branchId', applied.branchId)
  if (applied.search.trim()) params.set('search', applied.search.trim())
  return params.toString()
})
function netStatus(net: Net): NetStatus { if (net.endedAt && !net.startedAt) return 'cancelled'; if (net.endedAt) return 'completed'; if (net.startedAt) return 'active'; return 'pending' }
function branchLabel(net: Net) { const name = net.branch?.name ?? ''; const callSign = net.callSign ?? net.branchCallSign?.callSign; return callSign ? `${callSign} · ${name}` : name }
function monthLabel(key: string) { return key ? format.monthYear(`${key}-01T12:00:00`) : '—' }

async function loadBranches() {
  try { const response = await api.get<Array<{ branch: Branch }>>('/users/me/branches'); availableBranches.value = response.map((membership) => membership.branch) }
  catch { availableBranches.value = [] }
}
async function fetchNets(append = false) {
  if (append) isLoadingMore.value = true
  else { page.value = 1; isLoading.value = true; loadFailed.value = false }
  try {
    const applied = query.applied.value
    const params = new URLSearchParams({ limit: String(pageSize), offset: String(append ? nets.value.length : 0) })
    for (const [key, value] of Object.entries(query.params.value)) if (value) params.set(key, value)
    params.set('branchFilter', applied.branchFilter)
    if (applied.branchFilter === 'selected' && applied.branchId) params.set('branchId', applied.branchId)
    else params.delete('branchId')
    const response = await api.get<FacetedList<Net> & { limit?: number; offset?: number }>(`/net?${params}`)
    nets.value = append ? [...nets.value, ...response.data] : response.data
    total.value = response.total
    if (!append) facets.value = response.facets
  } catch (error) {
    if (append) toast.error(translateError((error as ApiError).message))
    else { nets.value = []; total.value = 0; facets.value = undefined; loadFailed.value = true }
  } finally { isLoading.value = false; isLoadingMore.value = false }
}
function setToolbar(values: Record<string, string>) {
  if (values.branchFilter?.startsWith('branch:')) query.set({ branchFilter: 'selected', branchId: values.branchFilter.slice(7) })
  else if ('branchFilter' in values) query.set({ ...values, branchId: '' })
  else query.set(values)
}
function loadMore() { if (!isLoadingMore.value && hasMore.value) { page.value += 1; void fetchNets(true) } }
async function fetchSchedulers(append = false) {
  if (!canCreate.value) return
  if (append) isLoadingMoreSchedulers.value = true
  else { schedulerPage.value = 0; isLoadingSchedulers.value = true; schedulerLoadFailed.value = false }
  try {
    const params = new URLSearchParams({ status: 'active', limit: String(schedulerPageSize), offset: String(append ? schedulers.value.length : 0) })
    const applied = query.applied.value
    if (applied.branchFilter !== 'selected') params.set('branchFilter', applied.branchFilter)
    else if (applied.branchId) { params.set('branchFilter', 'branch'); params.set('branchId', applied.branchId) }
    if (applied.search.trim()) params.set('search', applied.search.trim())
    const response = await api.get<SchedulerResponse | Scheduler[]>(`/net-schedulers?${params}`)
    if ('data' in response) { schedulers.value = append ? [...schedulers.value, ...response.data] : response.data; schedulersTotal.value = response.total }
    else { schedulers.value = append ? [...schedulers.value, ...response] : response; schedulersTotal.value = response.length }
  } catch { if (!append) { schedulers.value = []; schedulersTotal.value = 0; schedulerLoadFailed.value = true } }
  finally { isLoadingSchedulers.value = false; isLoadingMoreSchedulers.value = false }
}
function openEditScheduler(id: string) { selectedSchedulerId.value = id; isEditSchedulerSheetOpen.value = true }
function refreshSchedulers() { void fetchSchedulers(); schedulerRefreshKey.value += 1 }
function createdNet() { void fetchNets(); void fetchSchedulers() }
watch(query.params, () => { void fetchNets(); void fetchSchedulers() }, { immediate: true })
void loadBranches()

// `?create=1` (command palette) opens the create sheet, also when already on this page.
const pagePath = route.path
watch(
  () => route.query.create,
  (create) => {
    if (create !== '1' || route.path !== pagePath) return
    if (canCreate.value) showCreateSheet.value = true
    const rest = { ...route.query }
    delete rest.create
    router.replace({ path: route.path, query: rest })
  },
  { immediate: true }
)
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
      <ListToolbar v-model:search="query.state.search" :search-placeholder="t('list.search.net')" :filters="toolbarFilters" :total="total" :entity="t('nets.name')" @change="setToolbar" />
      <ListCountLine :shown="nets.length" :total="total" :entity="t('nets.name')" :loading="isLoading" :shortcut="shortcut" :sort="query.state.sort" :sort-options="sortOptions" @change="query.set" />

      <template v-if="canCreate">
        <Separator class="my-6" />
        <section aria-labelledby="nets-schedulers-heading">
          <div class="mb-2"><SectionHeader heading-id="nets-schedulers-heading" :icon="CalendarRange" :title="t('scheduler.title')" class="mb-0" /><p class="mt-1 text-xs text-muted-foreground">{{ t('scheduler.sectionSubtitle') }}</p></div>
          <div v-if="isLoadingSchedulers" class="@container"><ListRowSkeleton :count="3" /></div>
          <EmptyState v-else-if="schedulerLoadFailed" compact variant="error" @retry="fetchSchedulers()" />
          <EmptyState v-else-if="schedulers.length === 0" compact :message="t('common.noResults')" />
          <div v-else class="@container"><SchedulerRow v-for="scheduler in schedulers" :key="scheduler.id" :scheduler="scheduler" :editable="canCreate" @edit="openEditScheduler(scheduler.id)" @updated="refreshSchedulers" /></div>
          <div v-if="hasMoreSchedulers" class="flex justify-center pt-3"><LoadMoreButton :loading="isLoadingMoreSchedulers" @load-more="fetchSchedulers(true)" /></div>
          <PastSchedulersSection :query="schedulerPastQuery" :refresh-key="schedulerRefreshKey" :show-edit-button="canCreate" @edit="openEditScheduler" @updated="refreshSchedulers" />
        </section>
        <Separator class="my-6" />
      </template>

      <section aria-labelledby="nets-sessions-heading">
        <div class="mb-2"><SectionHeader heading-id="nets-sessions-heading" :icon="Radio" :title="t('nets.nets')" class="mb-0" /></div>
        <div v-if="isLoading" class="@container"><ListRowSkeleton :count="6" /></div>
        <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchNets()" />
        <EmptyState v-else-if="nets.length === 0" :message="t('nets.noResults')" />
        <div v-else class="@container">
          <template v-for="group in groups" :key="group.key">
            <ListGroupHeader v-if="query.state.sort === 'newest' || query.state.sort === 'oldest'" :label="monthLabel(group.key)" :count="facetCount(facets, 'month', group.key)" />
            <NetRow v-for="net in group.items" :key="net.id" :id="net.id" :name="net.name" :date-time="format.dateTime(net.startedAt ?? net.scheduledAt ?? net.createdAt)" :branch-label="branchLabel(net)" :attendee-count="net.attendeeCount" :operator-call-sign="net.operatorCallSign ?? net.operator?.callSign ?? undefined" :status="netStatus(net)" />
          </template>
        </div>
        <div v-if="hasMore && !isLoading" class="flex justify-center pt-4 pb-16 lg:pb-0"><LoadMoreButton :loading="isLoadingMore" @load-more="loadMore" /></div>
      </section>
    </div>
    <CreateNetSheet :open="showCreateSheet" :default-branch-id="query.state.branchFilter === 'selected' ? query.state.branchId : undefined" @update:open="(open) => { showCreateSheet = open; if (!open) createdNet() }" @created="createdNet" />
    <EditNetSchedulerSheet :open="isEditSchedulerSheetOpen" :scheduler-id="selectedSchedulerId" @update:open="(open) => { isEditSchedulerSheetOpen = open; if (!open) refreshSchedulers() }" @updated="refreshSchedulers" />
    <MobileFab v-if="canCreate" :label="t('nets.createNet')" @click="showCreateSheet = true" />
  </AppLayout>
</template>
