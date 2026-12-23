<script setup lang="ts">
import { filterChip } from '@/lib/filters'
import { ref, onMounted, watch, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Upload } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import AppLayout from '@/components/layout/AppLayout.vue'
import {
  ConfirmDialog,
  EmptyState,
  FilterBar,
  LoadMoreButton,
  OperatorCard,
  OperatorCardSkeleton,
  SearchInput,
} from '@/components/shared'
import ImportOperatorsSheet from '@/components/operators/ImportOperatorsSheet.vue'
import { useAsyncStaleGuard, usePersistedFilters } from '@/composables'
import { api, type ApiError } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { type UserRole } from '@/lib/ui-helpers'
import { translateError } from '@/i18n'

interface Operator {
  id: string
  callSign: string
  prefix?: string
  suffix?: string
  fullName?: string
  city?: string
  district?: string
  gridSquare?: string
  attendedCount: number
  managedCount: number
  deleteBlockers?: ('user' | 'scheduler' | 'managed' | 'attended')[]
  user?: {
    id?: string
    fullName?: string
    role?: UserRole
    picture?: string
  }
}

interface OperatorsResponse {
  data: Operator[]
  total: number
}

const { t } = useI18n()
const authStore = useAuthStore()

type MembershipFilter = 'all' | 'registered' | 'unregistered'

const operators = ref<Operator[]>([])
const total = ref(0)
const isLoading = ref(true)
const loadFailed = ref(false)
const isLoadingMore = ref(false)
const isImportSheetOpen = ref(false)
const search = ref('')
const membershipFilter = ref<MembershipFilter>('all')
const page = ref(1)
const pageSize = 48
const hasMore = ref(true)

const operatorsListGuard = useAsyncStaleGuard()

const showDeleteDialog = ref(false)
const operatorToDelete = ref<Operator | null>(null)
const isDeleting = ref(false)

let searchTimeout: ReturnType<typeof setTimeout> | null = null

const fetchOperators = async (append = false) => {
  const token = append ? operatorsListGuard.beginAppend() : operatorsListGuard.beginReplace()

  if (append) {
    isLoadingMore.value = true
  } else {
    isLoading.value = true
    loadFailed.value = false
  }

  try {
    const params = new URLSearchParams()
    params.set('pageNumber', String(page.value))
    params.set('pageSize', String(pageSize))
    if (search.value) params.set('search', search.value)
    if (membershipFilter.value !== 'all') params.set('membership', membershipFilter.value)

    const response = await api.get<OperatorsResponse>(`/operator?${params.toString()}`)

    if (!operatorsListGuard.isCurrent(token)) {
      return
    }

    if (append) {
      operators.value = [...operators.value, ...response.data]
    } else {
      operators.value = response.data
    }

    total.value = response.total
    hasMore.value = operators.value.length < response.total
  } catch (error) {
    if (!operatorsListGuard.isCurrent(token)) {
      return
    }
    if (append) toast.error(translateError((error as ApiError).message))
    else {
      operators.value = []
      total.value = 0
      hasMore.value = false
      loadFailed.value = true
    }
  } finally {
    if (operatorsListGuard.isCurrent(token)) {
      isLoading.value = false
      isLoadingMore.value = false
    }
  }
}

const getDeleteBlockedReasons = (op: Operator) => {
  if (!authStore.canManageRequestQueues) return undefined
  return op.deleteBlockers?.map(blocker => t(`operators.deleteBlocked.${blocker}`))
}

const handleDeleteClick = (op: Operator) => {
  operatorToDelete.value = op
  showDeleteDialog.value = true
}

const confirmDelete = async () => {
  if (!operatorToDelete.value) return
  isDeleting.value = true
  try {
    await api.delete(`/operator/${operatorToDelete.value.id}`)
    toast.success(t('operators.deleteOperatorSuccess'))
    operators.value = operators.value.filter(op => op.id !== operatorToDelete.value?.id)
    total.value--
  } catch (error: any) {
    console.error('Failed to delete operator:', error)
    toast.error(translateError(error.message || 'error.serverError'))
  } finally {
    isDeleting.value = false
    showDeleteDialog.value = false
    operatorToDelete.value = null
  }
}

const handleSearch = () => {
  if (searchTimeout) {
    clearTimeout(searchTimeout)
  }
  searchTimeout = setTimeout(() => {
    page.value = 1
    fetchOperators()
  }, 300)
}

const loadMore = () => {
  page.value++
  fetchOperators(true)
}

const handleFilterChange = () => {
  page.value = 1
  fetchOperators()
}

usePersistedFilters('operators', { search, membershipFilter })

watch(search, handleSearch)
watch(membershipFilter, handleFilterChange)

onMounted(() => {
  fetchOperators()
})

const activeFilters = computed(() => [
  ...filterChip('membership', membershipFilter, 'all', (v) => t(v === 'registered' ? 'operators.membershipRegistered' : 'operators.membershipUnregistered')),
])
</script>

<template>
  <AppLayout :title="t('nav.operators')">
    <div class="space-y-4">
      <FilterBar :filters="activeFilters">
        <template #search>
            <SearchInput
              v-model="search"
              :placeholder="t('operators.searchPlaceholder')"
            />
        </template>
        <Select v-model="membershipFilter">
          <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{{ t('operators.membershipAll') }}</SelectItem>
                <SelectItem value="registered">{{ t('operators.membershipRegistered') }}</SelectItem>
                <SelectItem value="unregistered">{{ t('operators.membershipUnregistered') }}</SelectItem>
              </SelectContent>
            </Select>
        <template #actions>
          <Button
            v-if="authStore.canManageRequestQueues"
            variant="outline"
            size="sm"
            @click="isImportSheetOpen = true"
          >
            <Upload class="size-4" />
            {{ t('operators.import') }}
          </Button>
        </template>
      </FilterBar>

      <Separator />

      <div v-if="isLoading" class="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <OperatorCardSkeleton v-for="i in pageSize" :key="i" />
      </div>

      <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchOperators()" />
      <EmptyState v-else-if="operators.length === 0" :message="t('operators.noResults')" />

      <div v-else class="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <OperatorCard
          v-for="op in operators"
          :key="op.id"
          :id="op.id"
          :call-sign="op.callSign"
          :prefix="op.prefix"
          :suffix="op.suffix"
          :full-name="op.fullName"
          :city="op.city"
          :district="op.district"
          :grid-square="op.gridSquare"
          :attended-count="op.attendedCount"
          :managed-count="op.managedCount"
          :user-full-name="op.user?.fullName"
          :user-picture="op.user?.picture"
          :global-role="op.user?.role"
          :show-delete="authStore.canManageRequestQueues && (op.deleteBlockers?.length ?? 0) === 0"
          :delete-blocked-reasons="getDeleteBlockedReasons(op)"
          @delete="handleDeleteClick(op)"
        />
      </div>

      <div v-if="!isLoading && !loadFailed" class="flex flex-wrap items-center justify-between gap-2 pt-4 pb-16 lg:pb-0">
        <p v-if="!isLoading && (total > 0 || operators.length > 0)" class="text-sm text-muted-foreground order-2 lg:order-1">
          {{ operators.length }}/{{ total }} {{ t('operators.name') }}
        </p>
        <div v-if="hasMore && !isLoading" class="order-1 lg:order-2 w-full lg:w-auto">
          <LoadMoreButton :loading="isLoadingMore" @load-more="loadMore" />
        </div>
      </div>
    </div>

    <ConfirmDialog
      v-model:open="showDeleteDialog"
      :title="t('operators.deleteOperator')"
      :description="t('operators.deleteOperatorConfirm')"
      :confirm-label="t('common.delete')"
      destructive
      :loading="isDeleting"
      @confirm="confirmDelete"
    />

    <ImportOperatorsSheet
      v-model:open="isImportSheetOpen"
      @imported="fetchOperators"
    />
  </AppLayout>
</template>
