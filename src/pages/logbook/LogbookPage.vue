<script setup lang="ts">
import { filterChip } from '@/lib/filters'
import { ref, computed, watch, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import { BookOpen, FileUp, Lock, Pencil, Plus, Trash2 } from 'lucide-vue-next'
import AppLayout from '@/components/layout/AppLayout.vue'
import { ConfirmDialog, EmptyState, FilterBar, IconButton, LoadMoreButton, MobileFab, StatusBadge } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { api, type ApiError } from '@/lib/api'
import { translateError } from '@/i18n'
import { DateTimePicker } from '@/components/ui/date-time-picker'
import { useFormat } from '@/composables'
import { parseUtcInput } from '@/lib/local-date-time'
import { LOGBOOK_ENTRY_STATUS_TONE } from '@/lib/status-tones'
import { useAuthStore } from '@/stores/auth'
import LogbookEntrySheet from '@/components/logbook/LogbookEntrySheet.vue'
import ImportAdifSheet from '@/components/logbook/ImportAdifSheet.vue'
import type { LogbookEntryStatus, LogbookItem, LogbookListResponse } from '@/types/logbook'
import { Card } from '@/components/ui/card'

const { t } = useI18n()
const { date, dateTime } = useFormat()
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
const fromDate = ref('')
const toDate = ref('')
const statusFilter = ref<'all' | 'UNCONFIRMED' | 'CONFIRMED' | 'NET'>('all')

const showEntrySheet = ref(false)
const showImportSheet = ref(false)
const editingEntry = ref<LogbookItem | null>(null)
const deletingEntry = ref<LogbookItem | null>(null)
const isDeleting = ref(false)

const hasMore = computed(() => items.value.length < total.value)
const canOpenNet = computed(() => authStore.hasRole('volunteer'))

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
    const from = fromDate.value ? parseUtcInput(fromDate.value) : null
    const toStart = toDate.value ? parseUtcInput(toDate.value) : null
    if (from) params.set('from', from.toISOString())
    if (toStart) {
      toStart.setUTCDate(toStart.getUTCDate() + 1)
      params.set('to', new Date(toStart.getTime() - 1).toISOString())
    }
    if (statusFilter.value !== 'all') params.set('status', statusFilter.value)
    params.set('pageNumber', String(pageNumber.value))
    params.set('pageSize', String(PAGE_SIZE))
    const res = await api.get<LogbookListResponse>(`/logbook?${params.toString()}`)
    items.value = reset ? res.data : [...items.value, ...res.data]
    total.value = res.total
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

watch([fromDate, toDate, statusFilter], () => {
  fetchLogbook(true)
})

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

onMounted(() => {
  fetchLogbook(true)
})

function statusLabelKey(status: LogbookEntryStatus): string {
  switch (status) {
    case 'UNCONFIRMED': return 'logbook.statusUnconfirmed'
    case 'CONFIRMED': return 'logbook.statusConfirmed'
    case 'NET_VERIFIED': return 'logbook.statusNetVerified'
    default: return 'logbook.statusNetRecord'
  }
}

/** "59 / 57", "59 / —", or empty when neither report was logged. */
function rstDisplay(item: LogbookItem): string {
  if (!item.rstSent && !item.rstRcvd) return ''
  return `${item.rstSent || '—'} / ${item.rstRcvd || '—'}`
}

function modeDisplay(item: LogbookItem): string {
  if (!item.mode) return '—'
  return item.submode ? `${item.mode} (${item.submode})` : item.mode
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
    await fetchLogbook(true)
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isDeleting.value = false
  }
}

const statusFilterLabels = {
  UNCONFIRMED: 'logbook.filterUnconfirmed',
  CONFIRMED: 'logbook.filterConfirmed',
  NET: 'logbook.filterNet',
  all: 'logbook.filterAll',
} as const
const dateChip = (prefix: string, value: string) => `${t(prefix)}: ${date(value)}`
const activeFilters = computed(() => [
  ...filterChip('from', fromDate, '', (v) => dateChip('logbook.from', v)),
  ...filterChip('to', toDate, '', (v) => dateChip('logbook.to', v)),
  ...filterChip('status', statusFilter, 'all', (v) => t(statusFilterLabels[v])),
])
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
      <FilterBar :filters="activeFilters">
        <DateTimePicker
          id="logbook-from"
          v-model="fromDate"
          :prefix="t('logbook.from')"
          class="w-52"
        />
        <DateTimePicker
          id="logbook-to"
          v-model="toDate"
          :prefix="t('logbook.to')"
          :min-date="fromDate || undefined"
          class="w-52"
        />
        <Select v-model="statusFilter">
          <SelectTrigger :aria-label="t('logbook.statusPrefix')">
            <span class="flex min-w-0 items-center gap-1.5">
              <span class="shrink-0 text-muted-foreground">{{ t('logbook.statusPrefix') }}:</span>
              <SelectValue />
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{{ t('logbook.filterAll') }}</SelectItem>
            <SelectItem value="UNCONFIRMED">{{ t('logbook.filterUnconfirmed') }}</SelectItem>
            <SelectItem value="CONFIRMED">{{ t('logbook.filterConfirmed') }}</SelectItem>
            <SelectItem value="NET">{{ t('logbook.filterNet') }}</SelectItem>
          </SelectContent>
        </Select>
      </FilterBar>

      <p v-if="!isLoading && (total > 0 || items.length > 0)" class="text-sm text-muted-foreground">
        {{ items.length }}/{{ total }} {{ t('logbook.nameEntity') }}
      </p>
      <Separator />

      <!-- Loading -->
      <div v-if="isLoading" class="space-y-3">
        <Skeleton v-for="i in PAGE_SIZE" :key="i" class="h-10" />
      </div>

      <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchLogbook(true)" />

      <!-- Empty -->
      <EmptyState v-else-if="items.length === 0" :icon="BookOpen" :message="t('logbook.empty')">
        <template #action>
          <Button variant="outline" @click="openCreate">
            <Plus class="size-4" />
            {{ t('logbook.addEntry') }}
          </Button>
          <Button variant="outline" @click="showImportSheet = true">
            <FileUp class="size-4" />
            {{ t('logbook.importAdif') }}
          </Button>
        </template>
      </EmptyState>

      <!-- Desktop table -->
      <template v-else>
      <div class="hidden md:block border rounded-md overflow-hidden">
        <table class="w-full text-sm text-left">
          <thead class="bg-muted">
            <tr>
              <th scope="col" class="px-3 py-2 font-medium whitespace-nowrap">{{ t('logbook.colTime') }}</th>
              <th scope="col" class="px-3 py-2 font-medium whitespace-nowrap">{{ t('logbook.colCounterpart') }}</th>
              <th scope="col" class="px-3 py-2 font-medium whitespace-nowrap">{{ t('logbook.colBand') }}</th>
              <th scope="col" class="px-3 py-2 font-medium whitespace-nowrap">{{ t('logbook.colMode') }}</th>
              <th scope="col" class="px-3 py-2 font-medium whitespace-nowrap">{{ t('logbook.colRst') }}</th>
              <th scope="col" class="px-3 py-2 font-medium whitespace-nowrap">{{ t('logbook.colStatus') }}</th>
              <th scope="col" class="px-3 py-2 font-medium whitespace-nowrap">{{ t('logbook.colActions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in items" :key="`${item.kind}-${item.id}`" class="border-t hover:bg-muted/50 transition-colors">
              <td class="px-3 py-2 whitespace-nowrap">{{ dateTime(item.qsoAt, { utc: true }) }}</td>
              <td class="px-3 py-2">
                <div class="font-medium">{{ item.counterpartCallSign }}</div>
                <template v-if="item.netName">
                  <router-link v-if="canOpenNet && item.netId" :to="`/nets/${item.netId}`" class="text-xs text-muted-foreground hover:underline">
                    {{ item.netName }}
                  </router-link>
                  <div v-else class="text-xs text-muted-foreground">{{ item.netName }}</div>
                </template>
              </td>
              <td class="px-3 py-2">{{ item.band ?? '—' }}</td>
              <td class="px-3 py-2">{{ modeDisplay(item) }}</td>
              <td class="px-3 py-2 whitespace-nowrap">{{ rstDisplay(item) || '—' }}</td>
              <td class="px-3 py-2">
                <StatusBadge :tone="LOGBOOK_ENTRY_STATUS_TONE[item.status]">{{ t(statusLabelKey(item.status)) }}</StatusBadge>
              </td>
              <td class="px-3 py-2">
                <div v-if="item.kind === 'entry' && item.status === 'UNCONFIRMED'" class="flex items-center gap-2">
                  <IconButton :label="t('common.edit')" size="icon" class="size-8" @click="openEdit(item)">
                    <Pencil class="size-4" />
                  </IconButton>
                  <IconButton variant="destructive" :label="t('common.delete')" size="icon" class="size-8" @click="deletingEntry = item">
                    <Trash2 class="size-4" />
                  </IconButton>
                </div>
                <span v-else-if="item.kind === 'entry'" :title="t('logbook.lockedTooltip')" :aria-label="t('logbook.lockedTooltip')" role="img"><Lock class="size-4 text-muted-foreground" aria-hidden="true" /></span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Mobile cards -->
      <div class="space-y-3 md:hidden">
        <Card compact v-for="item in items" :key="`${item.kind}-${item.id}`">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="font-medium">{{ item.counterpartCallSign }}</div>
              <div class="text-xs text-muted-foreground">{{ dateTime(item.qsoAt, { utc: true }) }}</div>
            </div>
            <StatusBadge class="shrink-0" :tone="LOGBOOK_ENTRY_STATUS_TONE[item.status]">{{ t(statusLabelKey(item.status)) }}</StatusBadge>
          </div>
          <template v-if="item.netName">
            <router-link v-if="canOpenNet && item.netId" :to="`/nets/${item.netId}`" class="text-xs text-muted-foreground hover:underline block">
              {{ item.netName }}
            </router-link>
            <div v-else class="text-xs text-muted-foreground">{{ item.netName }}</div>
          </template>
          <div class="flex items-center justify-between gap-2">
            <span class="text-sm">
              {{ [item.band, modeDisplay(item)].filter((v) => v && v !== '—').join(' · ') }}
              <span v-if="rstDisplay(item)" class="text-xs text-muted-foreground"> · RST {{ rstDisplay(item) }}</span>
            </span>
            <div v-if="item.kind === 'entry' && item.status === 'UNCONFIRMED'" class="flex items-center gap-2">
              <IconButton :label="t('common.edit')" size="icon" class="size-8" @click="openEdit(item)">
                <Pencil class="size-4" />
              </IconButton>
              <IconButton variant="destructive" :label="t('common.delete')" size="icon" class="size-8" @click="deletingEntry = item">
                <Trash2 class="size-4" />
              </IconButton>
            </div>
            <span v-else-if="item.kind === 'entry'" :title="t('logbook.lockedTooltip')" :aria-label="t('logbook.lockedTooltip')" role="img"><Lock class="size-4 text-muted-foreground" aria-hidden="true" /></span>
          </div>
        </Card>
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

    <LogbookEntrySheet v-model:open="showEntrySheet" :entry="editingEntry" @saved="fetchLogbook(true)" />
    <ImportAdifSheet v-model:open="showImportSheet" @imported="fetchLogbook(true)" />

    <MobileFab :label="t('logbook.addEntry')" @click="openCreate" />
  </AppLayout>
</template>
