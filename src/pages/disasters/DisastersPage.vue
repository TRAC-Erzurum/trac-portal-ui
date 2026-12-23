<script setup lang="ts">
import { filterChip } from '@/lib/filters'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Plus, Siren } from 'lucide-vue-next'
import AppLayout from '@/components/layout/AppLayout.vue'
import CreateDisasterSheet from '@/components/disasters/CreateDisasterSheet.vue'
import DisasterCard from '@/components/disasters/DisasterCard.vue'
import DisasterCardSkeleton from '@/components/disasters/DisasterCardSkeleton.vue'
import { EmptyState, FilterBar, LoadMoreButton, MobileFab, SectionHeader } from '@/components/shared'
import SegmentedControl from '@/components/shared/SegmentedControl.vue'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { useAsyncStaleGuard } from '@/composables'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import type { Disaster, DisasterListResponse } from '@/types/disaster'

type StatusTab = 'active' | 'archived'

const { t } = useI18n()
const authStore = useAuthStore()

const disasters = ref<Disaster[]>([])
const total = ref(0)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const loadMoreFailed = ref(false)
const loadFailed = ref(false)
const hasMore = ref(true)
const statusTab = ref<StatusTab>('active')
const showCreateSheet = ref(false)
const pageSize = 24

const listGuard = useAsyncStaleGuard()

const canCreate = computed(() => authStore.canCreateDisaster)

async function fetchDisasters(append = false) {
  const token = append ? listGuard.beginAppend() : listGuard.beginReplace()
  loadMoreFailed.value = false
  if (append) {
    isLoadingMore.value = true
  } else {
    isLoading.value = true
    loadFailed.value = false
  }

  try {
    const offset = append ? disasters.value.length : 0
    const params = new URLSearchParams()
    params.set('status', statusTab.value)
    params.set('limit', String(pageSize))
    params.set('offset', String(offset))

    const response = await api.get<DisasterListResponse>(`/disaster?${params.toString()}`)
    if (!listGuard.isCurrent(token)) return

    total.value = response.total
    disasters.value = append ? [...disasters.value, ...response.data] : response.data
    hasMore.value = disasters.value.length < response.total
  } catch {
    if (!listGuard.isCurrent(token)) return
    if (append) {
      loadMoreFailed.value = true
      return
    }
    disasters.value = []
    total.value = 0
    hasMore.value = false
    loadFailed.value = true
  } finally {
    if (listGuard.isCurrent(token)) {
      isLoading.value = false
      isLoadingMore.value = false
    }
  }
}

function loadMore() {
  fetchDisasters(true)
}

function handleCreated() {
  if (statusTab.value === 'active') {
    fetchDisasters()
  } else {
    statusTab.value = 'active'
  }
}

watch(statusTab, () => {
  fetchDisasters()
})

onMounted(() => {
  fetchDisasters()
})

const activeFilters = computed(() => [
  ...filterChip('status', statusTab, 'active', () => t('disaster.archivedTab')),
])
</script>

<template>
  <AppLayout :title="t('nav.disasters')">
    <div class="space-y-4">
      <FilterBar :filters="activeFilters">
        <SegmentedControl
          v-model="statusTab"
          :options="[
            { value: 'active', label: t('disaster.activeTab') },
            { value: 'archived', label: t('disaster.archivedTab') },
          ]"
          :aria-label="t('disaster.statusTabsAria')"
        />
        <template v-if="canCreate" #actions>
          <Button variant="default" class="hidden lg:inline-flex" @click="showCreateSheet = true">
            <Plus class="size-4" />
            {{ t('disaster.create') }}
          </Button>
        </template>
      </FilterBar>

      <Separator class="my-8" />

      <section aria-labelledby="disasters-list-heading">
        <SectionHeader heading-id="disasters-list-heading" :icon="Siren" :title="t('disaster.title')" />

        <div v-if="isLoading" class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
          <DisasterCardSkeleton v-for="i in pageSize" :key="i" />
        </div>

        <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchDisasters()" />
        <EmptyState v-else-if="disasters.length === 0" :message="t('disaster.noResults')" />

        <div v-else class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
          <DisasterCard v-for="disaster in disasters" :key="disaster.id" :disaster="disaster" />
        </div>

        <div v-if="!isLoading && !loadFailed" class="flex flex-wrap items-center justify-between gap-2 pt-4 pb-16 lg:pb-0">
          <p v-if="total > 0" class="text-sm text-muted-foreground order-2 lg:order-1">
            {{ disasters.length }}/{{ total }}
          </p>
          <div v-if="hasMore" class="order-1 lg:order-2 w-full lg:w-auto">
            <LoadMoreButton class="w-full lg:w-auto lg:px-8" :loading="isLoadingMore" :failed="loadMoreFailed" @load-more="loadMore" />
          </div>
        </div>
      </section>
    </div>

    <MobileFab v-if="canCreate" :label="t('disaster.create')" @click="showCreateSheet = true" />

    <CreateDisasterSheet v-model:open="showCreateSheet" @created="handleCreated" />
  </AppLayout>
</template>
