<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Package, Plus } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import AppLayout from '@/components/layout/AppLayout.vue'
import { ConfirmDialog, EmptyState, ListCountLine, ListGroupHeader, ListToolbar, LoadMoreButton, MobileFab, PageTabs, ListRowSkeleton } from '@/components/shared'
import BranchChannelsSection from '@/components/inventory/BranchChannelsSection.vue'
import EquipmentRow from '@/components/inventory/EquipmentRow.vue'
import CreateEquipmentSheet from '@/components/inventory/CreateEquipmentSheet.vue'
import EditEquipmentSheet from '@/components/inventory/EditEquipmentSheet.vue'
import EquipmentDetailSheet from '@/components/inventory/EquipmentDetailSheet.vue'
import { useAsyncStaleGuard, useListQuery, type PageTab } from '@/composables'
import { useAuthStore } from '@/stores/auth'
import { translateError } from '@/i18n'
import { api, loadFailureState, type ApiError, type LoadState } from '@/lib/api'
import { facetCount, facetOptions, groupConsecutive } from '@/lib/filters'
import type { FacetedList, Facets } from '@/types/facets'

interface Branch {
  id: string
  name: string
  city?: string
  isHeadquarters?: boolean
}

interface Equipment {
  id: string
  categoryId: string
  category: { id: string; name: string; parent?: { id: string; name: string; parent?: any }; photoPath?: string }
  statusId: string
  status: { id: string; name: string; color?: string }
  ownerType: 'operator' | 'branch'
  operatorId?: string
  operator?: { id: string; callSign: string }
  branchId?: string
  label?: string
  note?: string
  isVisible: boolean
  photos: Array<{ id: string; filePath: string; sortOrder: number }>
  propertyValues: Array<{ id: string; propertyDefinitionId: string; propertyDefinition: { id: string; name: string; type: string }; value: any }>
  createdAt: string
}

function rootCategory(item: Equipment) {
  let category = item.category
  while (category.parent) category = category.parent
  return category
}

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const branchEquipmentListGuard = useAsyncStaleGuard()
const memberEquipmentListGuard = useAsyncStaleGuard()

const branchId = computed(() => route.params.id as string)
const isBranchAdmin = computed(() =>
  authStore.canLeadBranch(branchId.value),
)

const branch = ref<Branch | null>(null)
const branchState = ref<LoadState>('loading')
const branchEquipmentFailed = ref(false)
const memberEquipmentFailed = ref(false)
const branchQuery = useListQuery({ search: '', categoryId: '', statusId: '', sort: 'category' }, { prefix: 'branch', allowed: { sort: ['category', 'name', 'newest'] } })
const memberQuery = useListQuery({ search: '', categoryId: '', statusId: '', sort: 'category' }, { prefix: 'members', allowed: { sort: ['category', 'name', 'newest'] } })
const branchFacets = ref<Facets>()
const memberFacets = ref<Facets>()
const sortOptions = [
  { value: 'category', label: t('list.sortBy.category') },
  { value: 'name', label: t('list.sortBy.name') },
  { value: 'newest', label: t('list.sortBy.newest') },
]
const branchFilters = computed(() => [
  { key: 'categoryId', label: t('list.filter.category'), value: branchQuery.state.categoryId, options: [{ value: '', label: t('list.all') }, ...facetOptions(branchFacets.value, 'categoryId')] },
  { key: 'statusId', label: t('list.filter.status'), value: branchQuery.state.statusId, options: [{ value: '', label: t('list.all') }, { value: 'non-default', label: t('list.p5.problematic'), count: facetCount(branchFacets.value, 'statusId', 'non-default') }, ...facetOptions(branchFacets.value, 'statusId').filter((option) => option.value !== 'non-default')] },
])
const memberFilters = computed(() => [
  { key: 'categoryId', label: t('list.filter.category'), value: memberQuery.state.categoryId, options: [{ value: '', label: t('list.all') }, ...facetOptions(memberFacets.value, 'categoryId')] },
  { key: 'statusId', label: t('list.filter.status'), value: memberQuery.state.statusId, options: [{ value: '', label: t('list.all') }, { value: 'non-default', label: t('list.p5.problematic'), count: facetCount(memberFacets.value, 'statusId', 'non-default') }, ...facetOptions(memberFacets.value, 'statusId').filter((option) => option.value !== 'non-default')] },
])
const branchQueryActive = computed(() => Boolean(branchQuery.state.search || branchQuery.state.categoryId || branchQuery.state.statusId))
const memberQueryActive = computed(() => Boolean(memberQuery.state.search || memberQuery.state.categoryId || memberQuery.state.statusId))
const branchShortcut = computed(() => ({ key: 'statusId', value: 'non-default', current: branchQuery.state.statusId, count: facetCount(branchFacets.value, 'statusId', 'non-default'), label: t('list.shortcut.problem', { count: facetCount(branchFacets.value, 'statusId', 'non-default') }), tone: 'danger' as const }))
const memberShortcut = computed(() => ({ key: 'statusId', value: 'non-default', current: memberQuery.state.statusId, count: facetCount(memberFacets.value, 'statusId', 'non-default'), label: t('list.shortcut.problem', { count: facetCount(memberFacets.value, 'statusId', 'non-default') }), tone: 'danger' as const }))

// Branch equipment state
const branchEquipment = ref<Equipment[]>([])
// null until the first response, so the tab count is not shown as 0 before it loads
const branchTotal = ref<number | null>(null)
const isLoadingBranch_ = ref(true)
const isLoadingMoreBranch = ref(false)
const branchPage = ref(1)
const hasBranchMore = computed(() => branchEquipment.value.length < (branchTotal.value ?? 0))

// Member equipment state
const memberEquipment = ref<Equipment[]>([])
const memberTotal = ref<number | null>(null)
const isLoadingMember = ref(true)
const isLoadingMoreMember = ref(false)
const memberPage = ref(1)
const hasMemberMore = computed(() => memberEquipment.value.length < (memberTotal.value ?? 0))
const tabs = computed<PageTab[]>(() => [
  { value: 'branch', label: t('inventory.branchInventory'), count: branchTotal.value },
  { value: 'members', label: t('inventory.memberEquipment'), count: memberTotal.value },
])
const groupedBranchEquipment = computed(() => groupConsecutive(branchEquipment.value, (item) => rootCategory(item).id))
const groupedMemberEquipment = computed(() => groupConsecutive(memberEquipment.value, (item) => rootCategory(item).id))

const pageSize = 48

const showCreateSheet = ref(false)
const detailEquipmentId = ref<string | null>(null)
const showDetailSheet = ref(false)
const editingEquipmentId = ref<string | null>(null)
const showEditSheet = ref(false)
const showDeleteDialog = ref(false)
const deletingEquipment = ref<Equipment | null>(null)
const isDeleting = ref(false)

async function fetchBranch() {
  branchState.value = 'loading'
  try {
    branch.value = await api.get<Branch>(`/branches/${branchId.value}`)
    if (branch.value?.isHeadquarters) {
      router.replace(`/branches/${branchId.value}`)
      return
    }
    branchState.value = 'ready'
  } catch (e) {
    branchState.value = loadFailureState(e)
  }
}

async function fetchBranchEquipment(append = false) {
  const token = append ? branchEquipmentListGuard.beginAppend() : branchEquipmentListGuard.beginReplace()
  if (append) {
    isLoadingMoreBranch.value = true
  } else {
    isLoadingBranch_.value = true
    branchEquipmentFailed.value = false
    branchPage.value = 1
  }

  try {
    const params = new URLSearchParams()
    params.set('pageNumber', String(append ? branchPage.value : 1))
    params.set('pageSize', String(pageSize))
    for (const [key, value] of Object.entries(branchQuery.params.value)) if (value) params.set(key, value)

    const result = await api.get<FacetedList<Equipment>>(
      `/equipment/branch/${branchId.value}?${params.toString()}`,
    )

    if (!branchEquipmentListGuard.isCurrent(token)) {
      return
    }

    if (append) {
      branchEquipment.value = [...branchEquipment.value, ...result.data]
    } else {
      branchEquipment.value = result.data
    }
    branchTotal.value = result.total
    if (!append) branchFacets.value = result.facets
  } catch (e) {
    if (!branchEquipmentListGuard.isCurrent(token)) {
      return
    }
    if (append) toast.error(translateError((e as ApiError).message))
    else {
      branchEquipment.value = []
      branchEquipmentFailed.value = true
    }
  } finally {
    if (branchEquipmentListGuard.isCurrent(token)) {
      isLoadingBranch_.value = false
      isLoadingMoreBranch.value = false
    }
  }
}

async function fetchMemberEquipment(append = false) {
  const token = append ? memberEquipmentListGuard.beginAppend() : memberEquipmentListGuard.beginReplace()
  if (append) {
    isLoadingMoreMember.value = true
  } else {
    isLoadingMember.value = true
    memberEquipmentFailed.value = false
    memberPage.value = 1
  }

  try {
    const params = new URLSearchParams()
    params.set('pageNumber', String(append ? memberPage.value : 1))
    params.set('pageSize', String(pageSize))
    for (const [key, value] of Object.entries(memberQuery.params.value)) if (value) params.set(key, value)

    const result = await api.get<FacetedList<Equipment>>(
      `/equipment/branch/${branchId.value}/members?${params.toString()}`,
    )

    if (!memberEquipmentListGuard.isCurrent(token)) {
      return
    }

    if (append) {
      memberEquipment.value = [...memberEquipment.value, ...result.data]
    } else {
      memberEquipment.value = result.data
    }
    memberTotal.value = result.total
    if (!append) memberFacets.value = result.facets
  } catch (e) {
    if (!memberEquipmentListGuard.isCurrent(token)) {
      return
    }
    if (append) toast.error(translateError((e as ApiError).message))
    else {
      memberEquipment.value = []
      memberEquipmentFailed.value = true
    }
  } finally {
    if (memberEquipmentListGuard.isCurrent(token)) {
      isLoadingMember.value = false
      isLoadingMoreMember.value = false
    }
  }
}

function loadMoreBranch() {
  branchPage.value++
  fetchBranchEquipment(true)
}

function loadMoreMember() {
  memberPage.value++
  fetchMemberEquipment(true)
}

function handleBranchCardClick(id: string) {
  detailEquipmentId.value = id
  showDetailSheet.value = true
}

function handleMemberCardClick(id: string) {
  detailEquipmentId.value = id
  showDetailSheet.value = true
}

function handleDetailEdit(id: string) {
  showDetailSheet.value = false
  editingEquipmentId.value = id
  showEditSheet.value = true
}

function handleDetailDeleted() {
  showDetailSheet.value = false
  detailEquipmentId.value = null
  fetchBranchEquipment()
}

async function confirmDelete() {
  if (!deletingEquipment.value || isDeleting.value) return
  isDeleting.value = true
  try {
    await api.delete(`/equipment/${deletingEquipment.value.id}`)
    toast.success(t('inventory.equipmentDeleted'))
    showDeleteDialog.value = false
    deletingEquipment.value = null
    fetchBranchEquipment()
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    isDeleting.value = false
  }
}

function handleCreated() {
  showCreateSheet.value = false
  fetchBranchEquipment()
}

function handleUpdated() {
  showEditSheet.value = false
  editingEquipmentId.value = null
  fetchBranchEquipment()
  fetchMemberEquipment()
}

function handleDeleted() {
  showEditSheet.value = false
  editingEquipmentId.value = null
  fetchBranchEquipment()
}

watch(branchQuery.params, () => {
  fetchBranchEquipment()
})

watch(memberQuery.params, () => {
  fetchMemberEquipment()
})

function loadPage() {
  fetchBranch()
  fetchBranchEquipment()
  fetchMemberEquipment()
}

onMounted(loadPage)
</script>

<template>
  <AppLayout
    :title="t('inventory.branchInventory')"
    :breadcrumb-label="t('inventory.title')"
  >
    <template #actions>
      <Button
        v-if="isBranchAdmin"
        variant="default"
        class="hidden lg:inline-flex"
        @click="showCreateSheet = true"
      >
        <Plus class="size-4" />
        {{ t('inventory.addEquipment') }}
      </Button>
    </template>

    <EmptyState v-if="branchState === 'notFound'" :message="t('error.notFound')">
      <template #action>
        <Button as-child variant="outline" size="sm">
          <RouterLink to="/branches">{{ t('common.backToList') }}</RouterLink>
        </Button>
      </template>
    </EmptyState>

    <EmptyState v-else-if="branchState === 'error'" variant="error" @retry="loadPage" />

    <div v-else class="space-y-4">
      <PageTabs :tabs="tabs" default-value="branch">
        <template #branch>
          <ListToolbar v-model:search="branchQuery.state.search" :search-placeholder="t('inventory.searchEquipment')" :filters="branchFilters" :total="branchTotal ?? 0" :entity="t('list.entity.equipment')" @change="branchQuery.set" />
          <ListCountLine :shown="branchEquipment.length" :total="branchTotal ?? 0" :entity="t('list.entity.equipment')" :loading="isLoadingBranch_" :shortcut="branchShortcut" :sort="branchQuery.state.sort" :sort-options="sortOptions" @change="branchQuery.set" />

          <div v-if="isLoadingBranch_" class="@container">
            <ListRowSkeleton :count="6" />
          </div>

          <EmptyState v-else-if="branchEquipmentFailed" variant="error" @retry="fetchBranchEquipment()" />
          <EmptyState v-else-if="branchEquipment.length === 0" :icon="Package" :message="branchQueryActive ? t('common.noResults') : t('inventory.noEquipmentYet')" />

          <div v-else class="@container">
            <template v-if="branchQuery.state.sort === 'category'">
              <template v-for="group in groupedBranchEquipment" :key="group.key">
                <ListGroupHeader :label="rootCategory(group.items[0]!).name" :count="facetCount(branchFacets, 'rootCategoryId', group.key)" />
                <EquipmentRow v-for="item in group.items" :key="item.id" :equipment="item" @select="handleBranchCardClick" />
              </template>
            </template>
            <EquipmentRow v-else v-for="item in branchEquipment" :key="item.id" :equipment="item" @select="handleBranchCardClick" />
          </div>

          <div v-if="hasBranchMore && !isLoadingBranch_" class="pt-4">
            <LoadMoreButton :loading="isLoadingMoreBranch" @load-more="loadMoreBranch" />
          </div>

          <BranchChannelsSection :key="branchId" :branch-id="branchId" :branch-name="branch?.name" :branch-city="branch?.city" />
        </template>

        <template #members>
          <ListToolbar v-model:search="memberQuery.state.search" :search-placeholder="t('inventory.searchEquipment')" :filters="memberFilters" :total="memberTotal ?? 0" :entity="t('list.entity.equipment')" @change="memberQuery.set" />
          <ListCountLine :shown="memberEquipment.length" :total="memberTotal ?? 0" :entity="t('list.entity.equipment')" :loading="isLoadingMember" :shortcut="memberShortcut" :sort="memberQuery.state.sort" :sort-options="sortOptions" @change="memberQuery.set" />

          <div v-if="isLoadingMember" class="@container">
            <ListRowSkeleton :count="6" />
          </div>

          <EmptyState v-else-if="memberEquipmentFailed" variant="error" @retry="fetchMemberEquipment()" />
          <EmptyState v-else-if="memberEquipment.length === 0" :icon="Package" :message="memberQueryActive ? t('common.noResults') : t('inventory.emptyState')" />

          <div v-else class="@container">
            <template v-if="memberQuery.state.sort === 'category'">
              <template v-for="group in groupedMemberEquipment" :key="group.key">
                <ListGroupHeader :label="rootCategory(group.items[0]!).name" :count="facetCount(memberFacets, 'rootCategoryId', group.key)" />
                <EquipmentRow v-for="item in group.items" :key="item.id" :equipment="{ ...item, ownerName: item.operator?.callSign }" owner-shown @select="handleMemberCardClick" />
              </template>
            </template>
            <EquipmentRow v-else v-for="item in memberEquipment" :key="item.id" :equipment="{ ...item, ownerName: item.operator?.callSign }" owner-shown @select="handleMemberCardClick" />
          </div>

          <div v-if="hasMemberMore && !isLoadingMember" class="pt-4 pb-16 lg:pb-0">
            <LoadMoreButton :loading="isLoadingMoreMember" @load-more="loadMoreMember" />
          </div>
        </template>
      </PageTabs>

      <EquipmentDetailSheet
        :open="showDetailSheet"
        :equipment-id="detailEquipmentId"
        @update:open="showDetailSheet = $event"
        @edit="handleDetailEdit"
        @deleted="handleDetailDeleted"
      />

      <CreateEquipmentSheet
        :open="showCreateSheet"
        owner-type="branch"
        :branch-id="branchId"
        @update:open="showCreateSheet = $event"
        @created="handleCreated"
      />

      <EditEquipmentSheet
        :open="showEditSheet"
        :equipment-id="editingEquipmentId"
        @update:open="showEditSheet = $event"
        @updated="handleUpdated"
        @deleted="handleDeleted"
      />

      <ConfirmDialog
        v-model:open="showDeleteDialog"
        :title="t('inventory.deleteEquipment')"
        :description="deletingEquipment?.label || deletingEquipment?.category?.name"
        :confirm-label="t('common.delete')"
        destructive
        :loading="isDeleting"
        @confirm="confirmDelete"
      />
    </div>

    <MobileFab v-if="isBranchAdmin" :label="t('inventory.addEquipment')" @click="showCreateSheet = true" />
  </AppLayout>
</template>
