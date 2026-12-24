<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import { BookOpen, FileUp, Plus } from 'lucide-vue-next'
import AppLayout from '@/components/layout/AppLayout.vue'
import { ConfirmDialog, EmptyState, ListCountLine, ListRowSkeleton, ListToolbar, LoadMoreButton, MobileFab } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { api, type ApiError } from '@/lib/api'
import { translateError } from '@/i18n'
import { useFormat, useListQuery } from '@/composables'
import { facetCount, facetOptions, withFacetCounts } from '@/lib/filters'
import { useAuthStore } from '@/stores/auth'
import LogbookEntrySheet from '@/components/logbook/LogbookEntrySheet.vue'
import ImportAdifSheet from '@/components/logbook/ImportAdifSheet.vue'
import LogbookRow from '@/components/logbook/LogbookRow.vue'
import LogbookStrip from '@/components/logbook/LogbookStrip.vue'
import LogbookDetailSheet from '@/components/logbook/LogbookDetailSheet.vue'
import type { LogbookEntryStatus, LogbookItem, LogbookListResponse } from '@/types/logbook'

const { t } = useI18n()
const { dateTime } = useFormat()
const authStore = useAuthStore()
const route = useRoute()
const router = useRouter()

const PAGE_SIZE = 20

const items = ref<LogbookItem[]>([])
const total = ref(0)
const pageNumber = ref(1)
const isLoading = ref(false)
const isLoadingMore = ref(false)
const loadFailed = ref(false)
const query = useListQuery({ search: '', status: '', band: '', mode: '', from: '', to: '', sort: 'newest' }, { allowed: { status: ['', 'UNCONFIRMED', 'CONFIRMED', 'NET'], sort: ['newest', 'oldest', 'callSign'] } })
const facets = ref<LogbookListResponse['facets']>()
const detailItem = ref<LogbookItem | null>(null)

const showEntrySheet = ref(false)
const showImportSheet = ref(false)
const editingEntry = ref<LogbookItem | null>(null)
const deletingEntry = ref<LogbookItem | null>(null)
const isDeleting = ref(false)
const summaryVersion = ref(0)

/** After an entry is saved, deleted or imported: the list and the summary strip. */
async function handleChanged() {
  summaryVersion.value += 1
  await fetchLogbook(true)
}

const hasMore = computed(() => items.value.length < total.value)
const toolbarFilters = computed(() => [
  { key: 'status', label: t('list.filter.status'), value: query.state.status, options: withFacetCounts([{ value: '', label: t('list.all') }, { value: 'UNCONFIRMED', label: t('logbook.filterUnconfirmed') }, { value: 'CONFIRMED', label: t('logbook.filterConfirmed') }, { value: 'NET', label: t('logbook.filterNet') }], facets.value, 'status') },
  { key: 'band', label: t('list.filter.band'), value: query.state.band, collapses: false, options: [{ value: '', label: t('list.all') }, ...facetOptions(facets.value, 'band')] },
  { key: 'mode', label: t('list.filter.mode'), value: query.state.mode, collapses: true, options: [{ value: '', label: t('list.all') }, ...facetOptions(facets.value, 'mode')] },
  { type: 'date-range' as const, key: 'date', label: t('list.filter.date'), from: query.state.from, to: query.state.to },
])
const sortOptions = [{ value: 'newest', label: t('list.sortBy.newest') }, { value: 'oldest', label: t('list.sortBy.oldest') }, { value: 'callSign', label: t('list.sortBy.callSign') }]

async function fetchLogbook(reset = false) {
  if (reset) {
    pageNumber.value = 1
    items.value = []
    isLoading.value = true
    loadFailed.value = false
  } else {
    isLoadingMore.value = true
  }
  try {
    const params = new URLSearchParams()
    // UTC days, as the rows show them: from = start of the first day, to = end of the last day (inclusive).
    for (const [key, value] of Object.entries(query.params.value)) if (value) params.set(key, value)
    if (query.applied.value.from) params.set('from', `${query.applied.value.from}T00:00:00.000Z`)
    if (query.applied.value.to) params.set('to', `${query.applied.value.to}T23:59:59.999Z`)
    params.set('pageNumber', String(pageNumber.value))
    params.set('pageSize', String(PAGE_SIZE))
    const res = await api.get<LogbookListResponse>(`/logbook?${params.toString()}`)
    items.value = reset ? res.data : [...items.value, ...res.data]
    total.value = res.total
    if (reset) facets.value = res.facets
  } catch (e) {
    if (reset) loadFailed.value = true
    else {
      pageNumber.value -= 1
    toast.error(translateError((e as ApiError).message))
    }
  } finally {
    isLoading.value = false
    isLoadingMore.value = false
  }
}

async function loadMore() {
  if (!hasMore.value || isLoadingMore.value) return
  pageNumber.value += 1
  await fetchLogbook(false)
}

// `?create=1` (command palette) opens the entry sheet, also when already on this page.
const pagePath = route.path
watch(
  () => route.query.create,
  (create) => {
    if (create !== '1' || route.path !== pagePath) return
    if (authStore.hasOperator) openCreate()
    const query = { ...route.query }
    delete query.create
    router.replace({ path: route.path, query })
  },
  { immediate: true }
)

// `?import=1` (dashboard quick actions) opens the ADIF import sheet.
watch(
  () => route.query.import,
  (value) => {
    if (value !== '1' || route.path !== pagePath) return
    if (authStore.hasOperator) showImportSheet.value = true
    const query = { ...route.query }
    delete query.import
    router.replace({ path: route.path, query })
  },
  { immediate: true }
)

watch(query.params, () => {
  fetchLogbook(true)
})
fetchLogbook(true)

function statusLabelKey(status: LogbookEntryStatus): string {
  switch (status) {
    case 'UNCONFIRMED': return 'logbook.statusUnconfirmed'
    case 'CONFIRMED': return 'logbook.statusConfirmed'
    case 'NET_VERIFIED': return 'logbook.statusNetVerified'
    default: return 'logbook.statusNetRecord'
  }
}

function openCreate() {
  editingEntry.value = null
  showEntrySheet.value = true
}

function openEdit(item: LogbookItem) {
  editingEntry.value = item
  showEntrySheet.value = true
}

async function handleDelete() {
  const item = deletingEntry.value
  if (!item || isDeleting.value) return
  isDeleting.value = true
  try {
    await api.delete(`/logbook/${item.id}`)
    toast.success(t('logbook.deleted'))
    deletingEntry.value = null
    await handleChanged()
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isDeleting.value = false
  }
}

const shortcut = computed(() => ({ key: 'status', value: 'UNCONFIRMED', current: query.state.status, count: facetCount(facets.value, 'status', 'UNCONFIRMED'), label: t('list.shortcut.unconfirmed', { count: facetCount(facets.value, 'status', 'UNCONFIRMED') }), tone: 'warning' as const }))
</script>

<template>
  <AppLayout :title="t('nav.logbook')">
    <template #actions>
      <Button variant="outline" @click="showImportSheet = true">
        <FileUp class="size-4" />
        {{ t('logbook.importAdif') }}
      </Button>
      <Button variant="default" class="hidden lg:inline-flex" @click="openCreate">
        <Plus class="size-4" />
        {{ t('logbook.addEntry') }}
      </Button>
    </template>

    <div class="space-y-4">
      <LogbookStrip :status="query.state.status" :version="summaryVersion" @add="openCreate" @update:status="query.set({ status: $event })" />

      <ListToolbar v-model:search="query.state.search" :search-placeholder="t('list.search.callSign')" :filters="toolbarFilters" :total="total" :entity="t('logbook.nameEntity')" @change="query.set" />

      <ListCountLine :shown="items.length" :total="total" :entity="t('logbook.nameEntity')" :loading="isLoading" :shortcut="shortcut" :sort="query.state.sort" :sort-options="sortOptions" @change="query.set" />
      <Separator />

      <!-- Loading -->
      <div v-if="isLoading" class="@container">
        <ListRowSkeleton :count="6" />
      </div>

      <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchLogbook(true)" />

      <!-- Empty -->
      <EmptyState v-else-if="items.length === 0" :icon="BookOpen" :message="t('logbook.empty')">
        <template #action>
          <Button variant="outline" size="sm" @click="openCreate">
            <Plus class="size-4" />
            {{ t('logbook.addEntry') }}
          </Button>
          <Button variant="outline" size="sm" @click="showImportSheet = true">
            <FileUp class="size-4" />
            {{ t('logbook.importAdif') }}
          </Button>
        </template>
      </EmptyState>

      <template v-else>
      <div class="@container">
        <LogbookRow v-for="item in items" :key="`${item.kind}-${item.id}`" :item="item" :date-time="dateTime(item.qsoAt, { utc: true })" @select="detailItem = $event" />
      </div>
      </template>

      <div v-if="hasMore && !isLoading" class="flex justify-center pt-4">
        <LoadMoreButton :loading="isLoadingMore" @load-more="loadMore" />
      </div>

      <!-- Room above the mobile bottom navigation -->
      <div class="pb-16 lg:pb-0" aria-hidden="true" />
    </div>

    <ConfirmDialog
      :open="deletingEntry !== null"
      :title="t('common.delete')"
      :description="t('logbook.deleteConfirm')"
      :confirm-label="t('common.delete')"
      destructive
      :loading="isDeleting"
      @update:open="deletingEntry = null"
      @confirm="handleDelete"
    />

    <LogbookEntrySheet v-model:open="showEntrySheet" :entry="editingEntry" @saved="handleChanged" />
    <LogbookDetailSheet :open="detailItem !== null" :item="detailItem" :date-time="(value) => dateTime(value, { utc: true })" :status-label="(status) => t(statusLabelKey(status))" @update:open="(open) => !open && (detailItem = null)" @edit="(item) => { detailItem = null; openEdit(item) }" @delete="(item) => { detailItem = null; deletingEntry = item }" />
    <ImportAdifSheet v-model:open="showImportSheet" @imported="handleChanged" />

    <MobileFab :label="t('logbook.addEntry')" @click="openCreate" />
  </AppLayout>
</template>
