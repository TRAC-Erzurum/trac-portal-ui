<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Package, Plus } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import AppLayout from '@/components/layout/AppLayout.vue'
import { ConfirmDialog, EmptyState, ListCountLine, ListGroupHeader, ListToolbar, LoadMoreButton, MobileFab, ListRowSkeleton } from '@/components/shared'
import EquipmentRow from '@/components/inventory/EquipmentRow.vue'
import CreateEquipmentSheet from '@/components/inventory/CreateEquipmentSheet.vue'
import EditEquipmentSheet from '@/components/inventory/EditEquipmentSheet.vue'
import EquipmentDetailSheet from '@/components/inventory/EquipmentDetailSheet.vue'
import { useAsyncStaleGuard, useListQuery } from '@/composables'
import { useAuthStore } from '@/stores/auth'
import { translateError } from '@/i18n'
import { api, loadFailureState, type ApiError, type LoadState } from '@/lib/api'
import { facetCount, facetOptions, groupConsecutive } from '@/lib/filters'
import type { FacetedList, Facets } from '@/types/facets'

interface Operator {
  id: string
  callSign: string
  prefix?: string
  suffix?: string
  fullName?: string
  user?: { id: string; fullName?: string; picture?: string }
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
  quantity?: number
  isVisible: boolean
  photos: Array<{ id: string; filePath: string; sortOrder: number }>
  propertyValues: Array<{ id: string; propertyDefinitionId: string; propertyDefinition: { id: string; name: string; type: string }; value: any }>
  createdAt: string
}

const { t } = useI18n()
const route = useRoute()
const authStore = useAuthStore()
const equipmentListGuard = useAsyncStaleGuard()

const operatorId = computed(() => route.params.id as string)
const isOwner = computed(() => authStore.user?.operator?.id === operatorId.value)

const operator = ref<Operator | null>(null)
const operatorState = ref<LoadState>('loading')

const equipment = ref<Equipment[]>([])
const equipmentTotal = ref(0)
const isLoadingEquipment = ref(true)
const isLoadingMore = ref(false)
const equipmentFailed = ref(false)
const pageNumber = ref(1)
const pageSize = 48
const hasMore = computed(() => equipment.value.length < equipmentTotal.value)

const query = useListQuery({ search: '', categoryId: '', statusId: '', sort: 'category' }, { allowed: { sort: ['category', 'name', 'newest'] } })
const facets = ref<Facets>()
const queryActive = computed(() => Boolean(query.state.search || query.state.categoryId || query.state.statusId))
const toolbarFilters = computed(() => [
  { key: 'categoryId', label: t('list.filter.category'), value: query.state.categoryId, options: [{ value: '', label: t('list.all') }, ...facetOptions(facets.value, 'categoryId')] },
  { key: 'statusId', label: t('list.filter.status'), value: query.state.statusId, options: [{ value: '', label: t('list.all') }, { value: 'non-default', label: t('list.p5.problematic'), count: facetCount(facets.value, 'statusId', 'non-default') }, ...facetOptions(facets.value, 'statusId').filter((option) => option.value !== 'non-default')] },
])
const sortOptions = [
  { value: 'category', label: t('list.sortBy.category') },
  { value: 'name', label: t('list.sortBy.name') },
  { value: 'newest', label: t('list.sortBy.newest') },
]
const shortcut = computed(() => ({ key: 'statusId', value: 'non-default', current: query.state.statusId, count: facetCount(facets.value, 'statusId', 'non-default'), label: t('list.shortcut.problem', { count: facetCount(facets.value, 'statusId', 'non-default') }), tone: 'danger' as const }))
function rootCategory(item: Equipment) {
  let category = item.category
  while (category.parent) category = category.parent
  return category
}
const groupedEquipment = computed(() => groupConsecutive(equipment.value, (item) => rootCategory(item).id))

const showCreateSheet = ref(false)
const detailEquipmentId = ref<string | null>(null)
const showDetailSheet = ref(false)
const editingEquipmentId = ref<string | null>(null)
const showEditSheet = ref(false)
const showDeleteDialog = ref(false)
const deletingEquipment = ref<Equipment | null>(null)
const isDeleting = ref(false)

async function fetchOperator() {
  operatorState.value = 'loading'
  try {
    operator.value = await api.get<Operator>(`/operator/${operatorId.value}`)
    operatorState.value = 'ready'
  } catch (e) {
    operatorState.value = loadFailureState(e)
  }
}

async function fetchEquipment(append = false) {
  const token = append ? equipmentListGuard.beginAppend() : equipmentListGuard.beginReplace()
  if (append) {
    isLoadingMore.value = true
  } else {
    isLoadingEquipment.value = true
    equipmentFailed.value = false
    pageNumber.value = 1
  }

  try {
    const params = new URLSearchParams()
    params.set('pageNumber', String(append ? pageNumber.value : 1))
    params.set('pageSize', String(pageSize))
    for (const [key, value] of Object.entries(query.params.value)) if (value) params.set(key, value)

    const result = await api.get<FacetedList<Equipment>>(
      `/equipment/operator/${operatorId.value}?${params.toString()}`,
    )

    if (!equipmentListGuard.isCurrent(token)) {
      return
    }

    if (append) {
      equipment.value = [...equipment.value, ...result.data]
    } else {
      equipment.value = result.data
    }
    equipmentTotal.value = result.total
    if (!append) facets.value = result.facets
  } catch (e) {
    if (!equipmentListGuard.isCurrent(token)) {
      return
    }
    if (append) toast.error(translateError((e as ApiError).message))
    else {
      equipment.value = []
      equipmentFailed.value = true
    }
  } finally {
    if (equipmentListGuard.isCurrent(token)) {
      isLoadingEquipment.value = false
      isLoadingMore.value = false
    }
  }
}

function loadMore() {
  pageNumber.value++
  fetchEquipment(true)
}

function handleCardClick(id: string) {
  detailEquipmentId.value = id
  showDetailSheet.value = true
}

function handleDetailEdit() {
  showDetailSheet.value = false
  if (detailEquipmentId.value) {
    editingEquipmentId.value = detailEquipmentId.value
    showEditSheet.value = true
  }
}

function handleDetailDeleted() {
  showDetailSheet.value = false
  detailEquipmentId.value = null
  fetchEquipment()
}

async function confirmDelete() {
  if (!deletingEquipment.value || isDeleting.value) return
  isDeleting.value = true
  try {
    await api.delete(`/equipment/${deletingEquipment.value.id}`)
    toast.success(t('inventory.equipmentDeleted'))
    showDeleteDialog.value = false
    deletingEquipment.value = null
    fetchEquipment()
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    isDeleting.value = false
  }
}

function handleCreated() {
  showCreateSheet.value = false
  fetchEquipment()
}

function handleUpdated() {
  showEditSheet.value = false
  editingEquipmentId.value = null
  fetchEquipment()
}

function handleDeleted() {
  showEditSheet.value = false
  editingEquipmentId.value = null
  fetchEquipment()
}

watch(query.params, () => {
  fetchEquipment()
})

function loadPage() {
  fetchOperator()
  fetchEquipment()
}

onMounted(() => {
  loadPage()
  
  // Check for equipment query param and open details sheet
  const equipmentId = route.query.equipment as string | undefined
  if (equipmentId) {
    detailEquipmentId.value = equipmentId
    showDetailSheet.value = true
  }
})

</script>

<template>
  <AppLayout
    :title="t('inventory.operatorInventory')"
    :breadcrumb-label="t('inventory.title')"
  >
    <template #actions>
      <Button
        v-if="isOwner"
        variant="default"
        class="hidden lg:inline-flex"
        @click="showCreateSheet = true"
      >
        <Plus class="size-4" />
        {{ t('inventory.addEquipment') }}
      </Button>
    </template>

    <EmptyState v-if="operatorState === 'notFound'" :message="t('error.notFound')">
      <template #action>
        <Button as-child variant="outline" size="sm">
          <RouterLink to="/operators">{{ t('common.backToList') }}</RouterLink>
        </Button>
      </template>
    </EmptyState>

    <EmptyState v-else-if="operatorState === 'error'" variant="error" @retry="loadPage" />

    <div v-else class="space-y-4">
      <ListToolbar v-model:search="query.state.search" :search-placeholder="t('inventory.searchEquipment')" :filters="toolbarFilters" :total="equipmentTotal" :entity="t('list.entity.equipment')" @change="query.set" />
      <ListCountLine :shown="equipment.length" :total="equipmentTotal" :entity="t('list.entity.equipment')" :loading="isLoadingEquipment" :shortcut="shortcut" :sort="query.state.sort" :sort-options="sortOptions" @change="query.set" />

      <div v-if="isLoadingEquipment" class="@container">
        <ListRowSkeleton :count="6" />
      </div>

      <EmptyState v-else-if="equipmentFailed" variant="error" @retry="fetchEquipment()" />

      <EmptyState
        v-else-if="equipment.length === 0"
        :icon="Package"
        :message="queryActive ? t('common.noResults') : isOwner ? t('inventory.noEquipmentYet') : t('inventory.emptyState')"
      />

      <div v-else class="@container">
        <template v-if="query.state.sort === 'category'">
          <template v-for="group in groupedEquipment" :key="group.key">
            <ListGroupHeader :label="rootCategory(group.items[0]!).name" :count="facetCount(facets, 'rootCategoryId', group.key)" />
            <EquipmentRow v-for="item in group.items" :key="item.id" :equipment="item" @select="handleCardClick" />
          </template>
        </template>
        <EquipmentRow v-else v-for="item in equipment" :key="item.id" :equipment="item" @select="handleCardClick" />
      </div>

      <div v-if="hasMore && !isLoadingEquipment" class="pt-4 pb-16 lg:pb-0">
        <LoadMoreButton :loading="isLoadingMore" @load-more="loadMore" />
      </div>

      <EquipmentDetailSheet
        :open="showDetailSheet"
        :equipment-id="detailEquipmentId"
        :can-edit="isOwner"
        @update:open="showDetailSheet = $event"
        @edit="handleDetailEdit"
        @deleted="handleDetailDeleted"
      />

      <CreateEquipmentSheet
        :open="showCreateSheet"
        owner-type="operator"
        :operator-id="operatorId"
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

    <MobileFab v-if="isOwner" :label="t('inventory.addEquipment')" @click="showCreateSheet = true" />
  </AppLayout>
</template>
