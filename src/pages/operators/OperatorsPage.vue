<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { MapPin, Trash2, Upload } from 'lucide-vue-next'
import AppLayout from '@/components/layout/AppLayout.vue'
import { ConfirmDialog, EmptyState, ListCountLine, ListRow, ListRowSkeleton, ListToolbar, LoadMoreButton, RowLinkButton, type ActionMenuItem } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { api, type ApiError } from '@/lib/api'
import { translateError } from '@/i18n'
import { useListQuery } from '@/composables'
import { withFacetCounts } from '@/lib/filters'
import { getMapLocatorUrl } from '@/lib/maidenhead'
import { formatCallSign } from '@/lib/formatters'
import { useAuthStore } from '@/stores/auth'
import { type UserRole } from '@/lib/ui-helpers'
import type { FacetedList } from '@/types/facets'
import ImportOperatorsSheet from '@/components/operators/ImportOperatorsSheet.vue'

interface Operator {
  id: string; callSign: string; prefix?: string; suffix?: string; fullName?: string; city?: string; district?: string; gridSquare?: string
  attendedCount: number; managedCount: number; deleteBlockers?: ('user' | 'scheduler' | 'managed' | 'attended')[]
  user?: { id?: string; fullName?: string; role?: UserRole; picture?: string }
}
const { t } = useI18n()
const authStore = useAuthStore()
const pageSize = 48
const operators = ref<Operator[]>([])
const total = ref(0)
const facets = ref<FacetedList<Operator>['facets']>()
const page = ref(1)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const loadFailed = ref(false)
const isImportSheetOpen = ref(false)
const operatorToDelete = ref<Operator | null>(null)
const isDeleting = ref(false)
const query = useListQuery({ search: '', membership: '', sort: 'relevance' }, {
  allowed: { membership: ['', 'registered', 'unregistered'], sort: ['relevance', 'attended', 'managed', 'callSign'] },
})
const sortOptions = [
  { value: 'relevance', label: t('list.sortBy.relevance') },
  { value: 'attended', label: t('list.sortBy.attended') },
  { value: 'managed', label: t('list.sortBy.managed') },
  { value: 'callSign', label: t('list.sortBy.callSign') },
]
const toolbarFilters = computed(() => [{
  key: 'membership', label: t('list.filter.membership'), value: query.state.membership,
  options: withFacetCounts([
    { value: '', label: t('list.all') },
    { value: 'registered', label: t('operators.membershipRegistered') },
    { value: 'unregistered', label: t('operators.membershipUnregistered') },
  ], facets.value, 'membership'),
}])
const hasMore = computed(() => operators.value.length < total.value)

async function fetchOperators(append = false) {
  if (append) isLoadingMore.value = true
  else { page.value = 1; isLoading.value = true; loadFailed.value = false }
  try {
    const params = new URLSearchParams({ pageNumber: String(append ? page.value : 1), pageSize: String(pageSize), ...query.params.value })
    const response = await api.get<FacetedList<Operator>>(`/operator?${params}`)
    operators.value = append ? [...operators.value, ...response.data] : response.data
    total.value = response.total
    if (!append) facets.value = response.facets
  } catch (error) {
    if (append) toast.error(translateError((error as ApiError).message))
    else { operators.value = []; total.value = 0; facets.value = undefined; loadFailed.value = true }
  } finally { isLoading.value = false; isLoadingMore.value = false }
}

function loadMore() { if (isLoadingMore.value || !hasMore.value) return; page.value += 1; void fetchOperators(true) }
async function confirmDelete() {
  const operator = operatorToDelete.value
  if (!operator || isDeleting.value) return
  isDeleting.value = true
  try {
    await api.delete(`/operator/${operator.id}`)
    toast.success(t('operators.deleteOperatorSuccess'))
    operators.value = operators.value.filter((item) => item.id !== operator.id)
    total.value = Math.max(0, total.value - 1)
  } catch (error) { toast.error(translateError((error as ApiError).message)) }
  finally { isDeleting.value = false; operatorToDelete.value = null }
}
function rowMenu(operator: Operator): ActionMenuItem[] {
  const items: ActionMenuItem[] = []
  const mapUrl = operator.gridSquare ? getMapLocatorUrl(operator.gridSquare) : null
  if (mapUrl) items.push({ key: 'map', label: t('map.showOnMap'), icon: MapPin, onSelect: () => window.open(mapUrl, '_blank', 'noopener,noreferrer') })
  if (authStore.canManageRequestQueues) {
    const disabledReason = operator.deleteBlockers?.map((blocker) => t(`operators.deleteBlocked.${blocker}`)).join('\n')
    items.push({ key: 'delete', label: t('common.delete'), icon: Trash2, destructive: true, disabledReason, onSelect: () => { operatorToDelete.value = operator } })
  }
  return items
}
watch(query.params, () => { void fetchOperators() }, { immediate: true })
</script>

<template>
  <AppLayout :title="t('nav.operators')">
    <template #actions>
      <Button
        v-if="authStore.canManageRequestQueues"
        variant="outline"
        @click="isImportSheetOpen = true"
      >
        <Upload class="size-4" />
        {{ t('operators.import') }}
      </Button>
    </template>

    <div class="space-y-4">
      <ListToolbar v-model:search="query.state.search" :search-placeholder="t('operators.searchPlaceholder')" :filters="toolbarFilters" :total="total" :entity="t('operators.name')" @change="query.set" />
      <ListCountLine :shown="operators.length" :total="total" :entity="t('operators.name')" :loading="isLoading" :sort="query.state.sort" :sort-options="sortOptions" @change="query.set" />
      <div v-if="isLoading" class="@container"><ListRowSkeleton :count="6" /></div>
      <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchOperators()" />
      <EmptyState v-else-if="operators.length === 0" :message="t('operators.noResults')" />
      <div v-else class="@container">
        <ListRow v-for="operator in operators" :key="operator.id" :title="formatCallSign(operator)" :title-secondary="operator.user?.fullName || operator.fullName || undefined" :subtitle="[operator.district, operator.city].filter(Boolean).join(', ') || '—'" :menu="rowMenu(operator)" :fields="[
          { label: t('list.field.attendees'), value: operator.attendedCount, numeric: true },
          { label: t('list.field.managed'), value: operator.managedCount, numeric: true, priority: 2 },
        ]">
          <template #actions>
            <RowLinkButton :to="`/operators/${operator.id}`" :label="t('operators.profile')" />
          </template>
        </ListRow>
      </div>
      <div v-if="hasMore && !isLoading" class="flex justify-center pt-4 pb-16 lg:pb-0"><LoadMoreButton :loading="isLoadingMore" @load-more="loadMore" /></div>
    </div>
    <ConfirmDialog :open="operatorToDelete !== null" :title="t('operators.deleteOperator')" :description="t('operators.deleteOperatorConfirm')" :confirm-label="t('common.delete')" destructive :loading="isDeleting" @update:open="(open) => !open && (operatorToDelete = null)" @confirm="confirmDelete" />
    <ImportOperatorsSheet v-model:open="isImportSheetOpen" @imported="fetchOperators" />
  </AppLayout>
</template>
