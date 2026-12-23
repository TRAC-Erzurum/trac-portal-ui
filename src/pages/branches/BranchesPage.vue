<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Plus } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Checkbox } from '@/components/ui/checkbox'
import AppLayout from '@/components/layout/AppLayout.vue'
import CreateBranchSheet from '@/components/branches/CreateBranchSheet.vue'
import { BranchCard, BranchCardSkeleton, EmptyState, FilterBar, LoadMoreButton, MobileFab, SearchInput } from '@/components/shared'
import { useAsyncStaleGuard, usePersistedFilters } from '@/composables'
import { api, type ApiError } from '@/lib/api'
import { toast } from 'vue-sonner'
import { translateError } from '@/i18n'
import { useAuthStore } from '@/stores/auth'

interface BranchCallSign {
  id: string
  callSign: string
  isDefault: boolean
}

interface Branch {
  id: string
  name: string
  type: 'branch' | 'representative'
  isHeadquarters: boolean
  isActive: boolean
  address?: string
  phone?: string
  email?: string
  callSigns: BranchCallSign[]
  createdAt: string
}

interface BranchesResponse {
  data: Branch[]
  total: number
}

const { t } = useI18n()
const authStore = useAuthStore()

const branches = ref<Branch[]>([])
const total = ref(0)
const isLoading = ref(true)
const loadFailed = ref(false)
const isLoadingMore = ref(false)
const search = ref('')
const includeInactive = ref(false)
const showCreateSheet = ref(false)
const page = ref(1)
const pageSize = 48
const hasMore = ref(true)

const branchesListGuard = useAsyncStaleGuard()

let searchTimeout: ReturnType<typeof setTimeout> | null = null

const canCreate = computed(() => {
  if (authStore.isSuperAdmin) return true
  return (
    authStore.user?.branchMemberships?.some(
      m => m.status === 'approved' && m.role === 'president',
    ) ?? false
  )
})

const fetchBranches = async (append = false) => {
  const token = append ? branchesListGuard.beginAppend() : branchesListGuard.beginReplace()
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
    if (includeInactive.value) params.set('includeInactive', 'true')

    const response = await api.get<BranchesResponse>(`/branches?${params.toString()}`)

    if (!branchesListGuard.isCurrent(token)) {
      return
    }

    if (append) {
      branches.value = [...branches.value, ...response.data]
    } else {
      branches.value = response.data
    }

    total.value = response.total
    hasMore.value = branches.value.length < response.total
  } catch (error) {
    if (!branchesListGuard.isCurrent(token)) {
      return
    }
    if (append) toast.error(translateError((error as ApiError).message))
    else {
    branches.value = []
      total.value = 0
      hasMore.value = false
      loadFailed.value = true
    }
  } finally {
    if (branchesListGuard.isCurrent(token)) {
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
    page.value = 1
    fetchBranches()
  }, 300)
}

const loadMore = () => {
  page.value++
  fetchBranches(true)
}

const handleBranchCreated = () => {
  showCreateSheet.value = false
  page.value = 1
  fetchBranches()
}

const toggleShowDeleted = () => {
  includeInactive.value = !includeInactive.value
}

const handleFilterChange = () => {
  page.value = 1
  fetchBranches()
}

usePersistedFilters('branches', { search, includeInactive })

watch(search, handleSearch)
watch(includeInactive, handleFilterChange)

onMounted(() => {
  fetchBranches()
})

const activeFilters = computed(() =>
  includeInactive.value
    ? [{ key: 'deleted', label: t('branches.showDeleted'), clear: toggleShowDeleted }]
    : [],
)
</script>

<template>
  <AppLayout :title="t('nav.branches')">
    <div class="space-y-4">
      <FilterBar :filters="activeFilters">
        <template #search>
            <SearchInput
              v-model="search"
              :placeholder="t('branches.searchPlaceholder')"
            />
        </template>
            <div
              v-if="canCreate"
          class="flex items-center gap-2 px-3 py-2 border rounded-md cursor-pointer select-none"
              @click="toggleShowDeleted"
            >
              <Checkbox
                :checked="includeInactive"
                class="pointer-events-none"
              />
              <span class="text-sm font-medium leading-none">
                {{ t('branches.showDeleted') }}
              </span>
            </div>
        <template #actions>
          <Button v-if="canCreate" variant="default" class="hidden lg:inline-flex" @click="showCreateSheet = true">
            <Plus class="size-4" />
            {{ t('branches.create') }}
          </Button>
        </template>
      </FilterBar>

      <Separator />

      <div v-if="isLoading" class="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <BranchCardSkeleton v-for="i in pageSize" :key="i" />
      </div>

      <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchBranches()" />
      <EmptyState v-else-if="branches.length === 0" :message="t('branches.noResults')" />

      <div v-else class="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <BranchCard
          v-for="branch in branches"
          :key="branch.id"
          :id="branch.id"
          :name="branch.name"
          :type="branch.type"
          :is-headquarters="branch.isHeadquarters"
          :is-active="branch.isActive"
          :call-signs="branch.callSigns"
        />
      </div>

      <div v-if="!isLoading && !loadFailed" class="flex flex-wrap items-center justify-between gap-2 pt-4 pb-16 lg:pb-0">
        <p v-if="!isLoading && (total > 0 || branches.length > 0)" class="text-sm text-muted-foreground order-2 lg:order-1">
          {{ branches.length }}/{{ total }} {{ t('branches.nameEntity') }}
        </p>
        <div v-if="hasMore && !isLoading" class="order-1 lg:order-2 w-full lg:w-auto">
          <LoadMoreButton :loading="isLoadingMore" @load-more="loadMore" />
        </div>
      </div>
    </div>

    <CreateBranchSheet 
      v-model:open="showCreateSheet"
      @created="handleBranchCreated"
    />

    <MobileFab v-if="canCreate" :label="t('branches.create')" @click="showCreateSheet = true" />
  </AppLayout>
</template>
