<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Plus } from 'lucide-vue-next'
import CreateDisasterSheet from '@/components/disasters/CreateDisasterSheet.vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import {
  EmptyState,
  ListCountLine,
  ListRow,
  ListRowSkeleton,
  LoadMoreButton,
  MobileFab,
  PageTabs,
  RowLinkButton,
} from '@/components/shared'
import { Button } from '@/components/ui/button'
import { useAsyncStaleGuard, useFormat, usePageTab, type PageTab } from '@/composables'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/lib/api'
import { facetCount } from '@/lib/filters'
import { DISASTER_STATUS_TONE } from '@/lib/status-tones'
import type { Disaster, DisasterListResponse } from '@/types/disaster'
import type { Facets } from '@/types/facets'

const { t } = useI18n()
const { dateTime } = useFormat()
const authStore = useAuthStore()

const disasters = ref<Disaster[]>([])
const facets = ref<Facets>({})
const total = ref(0)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const loadMoreFailed = ref(false)
const loadFailed = ref(false)
const hasMore = ref(true)
const showCreateSheet = ref(false)
const pageSize = 24

const listGuard = useAsyncStaleGuard()

const canCreate = computed(() => authStore.canCreateDisaster)

// Counts show only after the first response, so a tab never reads 0 while loading.
function statusCount(value: string): number | null {
  return facets.value.status ? facetCount(facets.value, 'status', value) : null
}

const tabs = computed<PageTab[]>(() => [
  { value: 'active', label: t('tabs.active'), count: statusCount('active') },
  { value: 'archived', label: t('tabs.archived'), count: statusCount('archived') },
])

const { current, select } = usePageTab(tabs, 'active')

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
    const query = new URLSearchParams()
    query.set('status', current.value)
    query.set('limit', String(pageSize))
    query.set('offset', String(offset))

    const response = await api.get<DisasterListResponse & { facets?: Facets }>(`/disaster?${query.toString()}`)
    if (!listGuard.isCurrent(token)) return

    total.value = response.total
    if (append) {
      disasters.value = [...disasters.value, ...response.data]
    } else {
      disasters.value = response.data
      facets.value = response.facets ?? {}
    }
    hasMore.value = disasters.value.length < response.total
  } catch {
    if (!listGuard.isCurrent(token)) return
    if (append) {
      loadMoreFailed.value = true
      return
    }
    disasters.value = []
    facets.value = {}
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
  void fetchDisasters(true)
}

// Selecting a tab changes `current`, and the watch below refetches.
function handleCreated() {
  if (current.value !== 'active') {
    select('active')
  } else {
    void fetchDisasters()
  }
}

watch(
  current,
  () => {
    void fetchDisasters()
  },
  { immediate: true },
)
</script>

<template>
  <AppLayout :title="t('nav.disasters')">
    <template v-if="canCreate" #actions>
      <Button variant="default" class="hidden lg:inline-flex" @click="showCreateSheet = true">
        <Plus class="size-4" />
        {{ t('disaster.create') }}
      </Button>
    </template>

    <PageTabs :tabs="tabs" default-value="active">
      <template v-for="tab in tabs" :key="tab.value" #[tab.value]>
        <div class="space-y-4">
          <ListCountLine
            :shown="disasters.length"
            :total="total"
            :entity="t('list.entity.disaster')"
            :loading="isLoading"
          />

          <ListRowSkeleton v-if="isLoading" :count="6" />

          <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchDisasters()" />
          <EmptyState v-else-if="disasters.length === 0" :message="t('disaster.noResults')" />

          <div v-else class="flex flex-col">
            <ListRow
              v-for="disaster in disasters"
              :key="disaster.id"
              :title="disaster.name"
              :subtitle="`${t(`disaster.disasterType.${disaster.type}`)} · ${dateTime(disaster.createdAt)}`"
              :status="[
                {
                  label: disaster.archivedAt ? t('list.value.archived') : t('list.value.active'),
                  tone: DISASTER_STATUS_TONE[disaster.archivedAt ? 'archived' : 'active'],
                },
              ]"
            >
              <template #actions>
                <RowLinkButton :to="`/disasters/${disaster.id}`" :label="t('common.detail')" />
              </template>
            </ListRow>
          </div>

          <div v-if="hasMore && !isLoading && !loadFailed" class="pt-4 pb-16 lg:pb-0">
            <LoadMoreButton :loading="isLoadingMore" :failed="loadMoreFailed" @load-more="loadMore" />
          </div>
        </div>
      </template>
    </PageTabs>

    <MobileFab v-if="canCreate" :label="t('disaster.create')" @click="showCreateSheet = true" />

    <CreateDisasterSheet v-model:open="showCreateSheet" @created="handleCreated" />
  </AppLayout>
</template>
