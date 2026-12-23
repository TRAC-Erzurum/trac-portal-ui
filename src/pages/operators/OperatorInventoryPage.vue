<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Package, Plus } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import AppLayout from '@/components/layout/AppLayout.vue'
import { ConfirmDialog, EmptyState, FilterBar, LoadMoreButton, MobileFab, SearchInput } from '@/components/shared'
import EquipmentCard from '@/components/inventory/EquipmentCard.vue'
import EquipmentCardSkeleton from '@/components/inventory/EquipmentCardSkeleton.vue'
import CreateEquipmentSheet from '@/components/inventory/CreateEquipmentSheet.vue'
import EditEquipmentSheet from '@/components/inventory/EditEquipmentSheet.vue'
import EquipmentDetailSheet from '@/components/inventory/EquipmentDetailSheet.vue'
import { useAsyncStaleGuard } from '@/composables'
import { useAuthStore } from '@/stores/auth'
import { translateError } from '@/i18n'
import { api, loadFailureState, type ApiError, type LoadState } from '@/lib/api'
import { flattenCategoriesWithLevel } from '@/lib/category-utils'
import { formatCallSign } from '@/lib/formatters'

interface Operator {
  id: string
  callSign: string
  prefix?: string
  suffix?: string
  fullName?: string
  user?: { id: string; fullName?: string; picture?: string }
}

interface EquipmentCategory {
  id: string
  name: string
  parentId: string | null
  children?: EquipmentCategory[]
}

interface EquipmentStatus {
  id: string
  name: string
  color: string | null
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

const categories = ref<EquipmentCategory[]>([])
const categoryOptions = computed(() => flattenCategoriesWithLevel(categories.value))
const statuses = ref<EquipmentStatus[]>([])

const search = ref('')
const categoryFilter = ref('all')
const statusFilter = ref('all')

const showCreateSheet = ref(false)
const detailEquipmentId = ref<string | null>(null)
const showDetailSheet = ref(false)
const editingEquipmentId = ref<string | null>(null)
const showEditSheet = ref(false)
const showDeleteDialog = ref(false)
const deletingEquipment = ref<Equipment | null>(null)
const isDeleting = ref(false)

const formattedCallSign = computed(() => {
  if (!operator.value) return '...'
  return formatCallSign(operator.value)
})

function buildCategoryPath(category: Equipment['category']): string {
  const parts: string[] = []
  let current: any = category
  while (current) {
    parts.unshift(current.name)
    current = current.parent
  }
  return parts.join(' > ')
}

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
    if (search.value) params.set('search', search.value)
    if (categoryFilter.value !== 'all') params.set('categoryId', categoryFilter.value)
    if (statusFilter.value !== 'all') params.set('statusId', statusFilter.value)

    const result = await api.get<{ data: Equipment[]; total: number }>(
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

async function fetchCategories() {
  try {
    categories.value = await api.get<EquipmentCategory[]>('/equipment-categories')
  } catch {
    categories.value = []
  }
}

async function fetchStatuses() {
  try {
    statuses.value = await api.get<EquipmentStatus[]>('/equipment-statuses')
  } catch {
    statuses.value = []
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

function handleEditClick(id: string) {
  editingEquipmentId.value = id
  showEditSheet.value = true
}

function handleDeleteClick(id: string) {
  deletingEquipment.value = equipment.value.find((e) => e.id === id) || null
  showDeleteDialog.value = true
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

let searchTimeout: ReturnType<typeof setTimeout> | null = null
watch(search, () => {
  if (searchTimeout) clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => fetchEquipment(), 300)
})

watch([categoryFilter, statusFilter], () => {
  fetchEquipment()
})

function loadPage() {
  fetchOperator()
  fetchCategories()
  fetchStatuses()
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
    :breadcrumb-items="[
      { label: t('nav.home'), to: '/dashboard' },
      { label: t('nav.operators'), to: '/operators' },
      { label: formattedCallSign, to: `/operators/${operatorId}` },
    ]"
    :breadcrumb-label="t('inventory.title')"
  >
    <EmptyState v-if="operatorState === 'notFound'" :message="t('error.notFound')">
      <template #action>
        <Button as-child variant="outline" size="sm">
          <RouterLink to="/operators">{{ t('common.backToList') }}</RouterLink>
        </Button>
      </template>
    </EmptyState>

    <EmptyState v-else-if="operatorState === 'error'" variant="error" @retry="loadPage" />

    <div v-else class="space-y-4">
      <FilterBar>
        <template #search>
          <SearchInput v-model="search" :placeholder="t('inventory.searchEquipment')" />
        </template>
        <Select v-model="categoryFilter">
          <SelectTrigger class="w-full sm:w-auto flex-1 min-w-30">
            <SelectValue :placeholder="t('inventory.allCategories')" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{{ t('inventory.allCategories') }}</SelectItem>
            <SelectItem
              v-for="item in categoryOptions"
              :key="item.category.id"
              :value="item.category.id"
            >
              <span :style="{ paddingLeft: `${item.level * 12}px` }">{{ item.category.name }}</span>
            </SelectItem>
          </SelectContent>
        </Select>
        <Select v-model="statusFilter">
          <SelectTrigger class="w-full sm:w-auto flex-1 min-w-30">
            <SelectValue :placeholder="t('inventory.allStatuses')" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{{ t('inventory.allStatuses') }}</SelectItem>
            <SelectItem v-for="s in statuses" :key="s.id" :value="s.id">
              {{ s.name }}
            </SelectItem>
          </SelectContent>
        </Select>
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
      </FilterBar>

      <div v-if="isLoadingEquipment" class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
        <EquipmentCardSkeleton v-for="i in 6" :key="i" />
      </div>

      <EmptyState v-else-if="equipmentFailed" variant="error" @retry="fetchEquipment()" />

      <EmptyState
        v-else-if="equipment.length === 0"
        :icon="Package"
        :message="isOwner ? t('inventory.noEquipmentYet') : t('inventory.emptyState')"
      />

      <div v-else class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
        <EquipmentCard
          v-for="item in equipment"
          :key="item.id"
          :id="item.id"
          :label="item.label"
          :category-name="item.category.name"
          :category-path="buildCategoryPath(item.category)"
          :category-photo-path="item.category.photoPath"
          :status-name="item.status.name"
          :status-color="item.status.color"
          :quantity="item.quantity"
          :is-visible="item.isVisible"
          :properties="item.propertyValues.map((pv) => ({ name: pv.propertyDefinition.name, value: pv.value, type: pv.propertyDefinition.type }))"
          :photo-paths="item.photos.map((p) => p.filePath)"
          :thumbnail-path="item.photos[0]?.filePath"
          :show-actions="isOwner"
          @click="handleCardClick"
          @edit="handleEditClick"
          @delete="handleDeleteClick"
        />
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
