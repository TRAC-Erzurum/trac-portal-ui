<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { Plus } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import AppLayout from '@/components/layout/AppLayout.vue'
import { EmptyState, ListCountLine, ListGroupHeader, ListRowSkeleton, ListToolbar, LoadMoreButton, MobileFab, PageTabs } from '@/components/shared'
import { Button } from '@/components/ui/button'
import CreateNetSheet from '@/components/nets/CreateNetSheet.vue'
import EditNetSchedulerSheet from '@/components/nets/EditNetSchedulerSheet.vue'
import NetRow from '@/components/nets/NetRow.vue'
import SchedulerPlanList from '@/components/nets/SchedulerPlanList.vue'
import { useFormat, useListQuery, useSchedulerPlanList, type PageTab } from '@/composables'
import { api, type ApiError } from '@/lib/api'
import { translateError } from '@/i18n'
import { facetCount, groupConsecutive, withFacetCounts } from '@/lib/filters'
import { useAuthStore } from '@/stores/auth'
import { NET_STATUS_TONE } from '@/lib/status-tones'
import type { NetStatus } from '@/types/net'
import type { FacetedList } from '@/types/facets'

interface Net {
  id: string; name: string; startedAt: string | null; endedAt: string | null; scheduledAt?: string | null; createdAt?: string
  certificateTemplateId?: string | null
  attendeeCount: number; operatorCallSign?: string | null; operator?: { callSign?: string } | null
  callSign?: string | null; branch?: { id: string; name: string; isHeadquarters?: boolean }; branchCallSign?: { callSign: string; isDefault: boolean }
}
interface Branch { id: string; name: string }
const { t } = useI18n()
const format = useFormat()
const authStore = useAuthStore()
const route = useRoute()
const router = useRouter()
const canCreate = computed(() => authStore.hasRole('member'))
const pageSize = 48
const nets = ref<Net[]>([])
const total = ref<number>()
const facets = ref<FacetedList<Net>['facets']>()
const page = ref(1)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const loadFailed = ref(false)
const showCreateSheet = ref(false)
const availableBranches = ref<Branch[]>([])
const selectedSchedulerId = ref<string | null>(null)
const isEditSchedulerSheetOpen = ref(false)
// "My branches" needs an approved membership; super admins and users without one start at "all".
const hasMyBranches = !authStore.isSuperAdmin && !!authStore.user?.branchMemberships?.some((membership) => membership.status === 'approved')
const defaultBranchFilter: string = hasMyBranches ? 'my-branches' : 'all'
const query = useListQuery({ search: '', status: '', dateFilter: '', branchFilter: defaultBranchFilter, branchId: '', sort: 'newest' }, {
  allowed: { status: ['', 'active', 'pending', 'completed', 'cancelled'], dateFilter: ['', 'week', 'month', '3months'], branchFilter: hasMyBranches ? ['all', 'my-branches', 'selected'] : ['all', 'selected'], sort: ['newest', 'oldest', 'name', 'attendees'] },
})
const hasMore = computed(() => nets.value.length < (total.value ?? 0))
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
    { value: '', label: t('list.all') }, ...(['active', 'pending', 'completed', 'cancelled'] as const).map((value) => ({ value, label: t(`list.value.${value}`) })),
  ], facets.value, 'status') },
  { key: 'dateFilter', label: t('list.filter.date'), value: query.state.dateFilter, options: withFacetCounts([
    { value: '', label: t('nets.dateAll') }, { value: 'week', label: t('nets.dateWeek') }, { value: 'month', label: t('nets.dateMonth') }, { value: '3months', label: t('nets.date3Months') },
  ], facets.value, 'dateFilter') },
  { key: 'branchFilter', label: t('list.filter.branch'), value: query.state.branchFilter === 'selected' ? `branch:${query.state.branchId}` : query.state.branchFilter, defaultValue: defaultBranchFilter, collapses: true, options: branchFilterOptions.value },
])
const planList = useSchedulerPlanList({
  branchFilter: { options: () => branchFilterOptions.value, defaultValue: defaultBranchFilter as 'my-branches' | 'all' },
  enabled: () => canCreate.value,
})
const tabs = computed<PageTab[]>(() => [
  { value: 'nets', label: t('tabs.nets'), count: total.value },
  { value: 'plan', label: t('tabs.plan'), count: planList.total, visible: canCreate.value },
])
const activeCount = computed(() => facetCount(facets.value, 'status', 'active'))
const shortcut = computed(() => ({ key: 'status', value: 'active', current: query.state.status, count: activeCount.value, label: t('list.shortcut.active', { count: activeCount.value }), tone: NET_STATUS_TONE.active }))
const groups = computed(() => groupConsecutive(nets.value, (net) => (net.scheduledAt || net.startedAt || net.createdAt || '').slice(0, 7)))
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
    else { nets.value = []; total.value = undefined; facets.value = undefined; loadFailed.value = true }
  } finally { isLoading.value = false; isLoadingMore.value = false }
}
function setToolbar(values: Record<string, string>) {
  if (values.branchFilter?.startsWith('branch:')) query.set({ branchFilter: 'selected', branchId: values.branchFilter.slice(7) })
  else if ('branchFilter' in values) query.set({ ...values, branchId: '' })
  else query.set(values)
}
function loadMore() { if (!isLoadingMore.value && hasMore.value) { page.value += 1; void fetchNets(true) } }
function openEditScheduler(id: string) { selectedSchedulerId.value = id; isEditSchedulerSheetOpen.value = true }
function createdNet() { void fetchNets(); planList.refresh() }
watch(query.params, () => void fetchNets(), { immediate: true })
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

    <PageTabs :tabs="tabs" default-value="nets">
      <template #nets>
        <div class="space-y-4">
          <ListToolbar v-model:search="query.state.search" :search-placeholder="t('list.search.net')" :filters="toolbarFilters" :total="total" :entity="t('nets.name')" @change="setToolbar" />
          <ListCountLine :shown="nets.length" :total="total ?? 0" :entity="t('nets.name')" :loading="isLoading" :shortcut="shortcut" :sort="query.state.sort" :sort-options="sortOptions" @change="query.set" />

          <div>
            <div v-if="isLoading" class="@container"><ListRowSkeleton :count="6" /></div>
            <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchNets()" />
            <EmptyState v-else-if="nets.length === 0" :message="t('nets.noResults')" />
            <div v-else class="@container">
              <template v-for="group in groups" :key="group.key">
                <ListGroupHeader v-if="query.state.sort === 'newest' || query.state.sort === 'oldest'" :label="monthLabel(group.key)" :count="facetCount(facets, 'month', group.key)" />
                <NetRow v-for="net in group.items" :key="net.id" :id="net.id" :name="net.name" :date-time="format.dateTime(net.startedAt ?? net.scheduledAt ?? net.createdAt)" :branch-label="branchLabel(net)" :attendee-count="net.attendeeCount" :operator-call-sign="net.operatorCallSign ?? net.operator?.callSign ?? undefined" :status="netStatus(net)" :certified="!!net.certificateTemplateId" />
              </template>
            </div>
            <div v-if="hasMore && !isLoading" class="flex justify-center pt-4 pb-16 lg:pb-0"><LoadMoreButton :loading="isLoadingMore" @load-more="loadMore" /></div>
          </div>
        </div>
      </template>
      <template #plan>
        <SchedulerPlanList :list="planList" :editable="canCreate" @edit="openEditScheduler" />
      </template>
    </PageTabs>
    <CreateNetSheet :open="showCreateSheet" :default-branch-id="query.state.branchFilter === 'selected' ? query.state.branchId : undefined" @update:open="(open) => { showCreateSheet = open; if (!open) createdNet() }" @created="createdNet" />
    <EditNetSchedulerSheet :open="isEditSchedulerSheetOpen" :scheduler-id="selectedSchedulerId" @update:open="(open) => { isEditSchedulerSheetOpen = open; if (!open) planList.refresh() }" @updated="planList.refresh()" />
    <MobileFab v-if="canCreate" :label="t('nets.createNet')" @click="showCreateSheet = true" />
  </AppLayout>
</template>
