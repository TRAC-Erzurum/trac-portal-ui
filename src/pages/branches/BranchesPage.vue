<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Plus } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import AppLayout from '@/components/layout/AppLayout.vue'
import { EmptyState, ListCountLine, ListRowSkeleton, ListToolbar, LoadMoreButton, MobileFab } from '@/components/shared'
import { Button } from '@/components/ui/button'
import BranchRow from '@/components/branches/BranchRow.vue'
import CreateBranchSheet from '@/components/branches/CreateBranchSheet.vue'
import { useListQuery } from '@/composables'
import { api, type ApiError } from '@/lib/api'
import { translateError } from '@/i18n'
import { withFacetCounts } from '@/lib/filters'
import { useAuthStore } from '@/stores/auth'
import type { FacetedList } from '@/types/facets'

interface BranchCallSign { id: string; callSign: string; isDefault: boolean }
interface Branch { id: string; name: string; type: 'branch' | 'representative'; isHeadquarters: boolean; isActive: boolean; callSigns: BranchCallSign[]; createdAt: string }
const { t } = useI18n()
const authStore = useAuthStore()
const pageSize = 48
const branches = ref<Branch[]>([])
const facets = ref<FacetedList<Branch>['facets']>()
const total = ref(0)
const page = ref(1)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const loadFailed = ref(false)
const showCreateSheet = ref(false)
const canCreate = computed(() => authStore.isSuperAdmin || (authStore.user?.branchMemberships?.some((membership) => membership.status === 'approved' && membership.role === 'president') ?? false))
const canSeeInactive = computed(() => canCreate.value)
const query = useListQuery({ search: '', includeInactive: '' }, { allowed: { includeInactive: ['', 'true'] } })
const hasMore = computed(() => branches.value.length < total.value)
const toolbarFilters = computed(() => canSeeInactive.value ? [{
  key: 'includeInactive', label: t('list.filter.status'), value: query.state.includeInactive, defaultValue: '',
  options: withFacetCounts([{ value: '', label: t('list.value.active') }, { value: 'true', label: t('list.all') }], facets.value, 'includeInactive'),
}] : [])

async function fetchBranches(append = false) {
  if (append) isLoadingMore.value = true
  else { page.value = 1; isLoading.value = true; loadFailed.value = false }
  try {
    const params = new URLSearchParams({ pageNumber: String(append ? page.value : 1), pageSize: String(pageSize), ...query.params.value })
    const response = await api.get<FacetedList<Branch>>(`/branches?${params}`)
    branches.value = append ? [...branches.value, ...response.data] : response.data
    total.value = response.total
    if (!append) facets.value = response.facets
  } catch (error) {
    if (append) toast.error(translateError((error as ApiError).message))
    else { branches.value = []; total.value = 0; facets.value = undefined; loadFailed.value = true }
  } finally { isLoading.value = false; isLoadingMore.value = false }
}
function loadMore() { if (!isLoadingMore.value && hasMore.value) { page.value += 1; void fetchBranches(true) } }
function handleCreated() { showCreateSheet.value = false; void fetchBranches() }
watch(query.params, () => { void fetchBranches() }, { immediate: true })
</script>

<template>
  <AppLayout :title="t('nav.branches')">
    <template #actions>
      <Button v-if="canCreate" variant="default" class="hidden lg:inline-flex" @click="showCreateSheet = true">
        <Plus class="size-4" />
        {{ t('branches.create') }}
      </Button>
    </template>

    <div class="space-y-4">
      <ListToolbar v-model:search="query.state.search" :search-placeholder="t('branches.searchPlaceholder')" :filters="toolbarFilters" :total="total" :entity="t('branches.nameEntity')" @change="query.set" />
      <ListCountLine :shown="branches.length" :total="total" :entity="t('branches.nameEntity')" :loading="isLoading" />
      <div v-if="isLoading" class="@container"><ListRowSkeleton :count="6" /></div>
      <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchBranches()" />
      <EmptyState v-else-if="branches.length === 0" :message="t('branches.noResults')" />
      <div v-else class="@container"><BranchRow v-for="branch in branches" :key="branch.id" v-bind="branch" /></div>
      <div v-if="hasMore && !isLoading" class="flex justify-center pt-4 pb-16 lg:pb-0"><LoadMoreButton :loading="isLoadingMore" @load-more="loadMore" /></div>
    </div>
    <CreateBranchSheet v-model:open="showCreateSheet" @created="handleCreated" />
    <MobileFab v-if="canCreate" :label="t('branches.create')" @click="showCreateSheet = true" />
  </AppLayout>
</template>
