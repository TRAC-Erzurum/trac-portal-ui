<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { BookOpen, ChevronDown, FileUp, Lock, Pencil, Plus, Trash2, X } from 'lucide-vue-next'
import AppLayout from '@/components/layout/AppLayout.vue'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { api, type ApiError } from '@/lib/api'
import { translateError } from '@/i18n'
import { DateTimePicker } from '@/components/ui/date-time-picker'
import { formatDateTime } from '@/lib/formatters'
import { parseLocalInput as localDayStart } from '@/lib/local-date-time'
import { useAuthStore } from '@/stores/auth'
import LogbookEntrySheet from '@/components/logbook/LogbookEntrySheet.vue'
import ImportAdifSheet from '@/components/logbook/ImportAdifSheet.vue'
import type { LogbookEntryStatus, LogbookItem, LogbookListResponse } from '@/types/logbook'

const { t, locale } = useI18n()
const authStore = useAuthStore()

const PAGE_SIZE = 20

const items = ref<LogbookItem[]>([])
const total = ref(0)
const pageNumber = ref(1)
const isLoading = ref(false)
const isLoadingMore = ref(false)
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
  } else {
    isLoadingMore.value = true
  }
  try {
    const params = new URLSearchParams()
    // Local days: from = start of the first day, to = end of the last day (inclusive).
    const from = fromDate.value ? localDayStart(fromDate.value) : null
    const toStart = toDate.value ? localDayStart(toDate.value) : null
    if (from) params.set('from', from.toISOString())
    if (toStart) {
      toStart.setDate(toStart.getDate() + 1)
      params.set('to', new Date(toStart.getTime() - 1).toISOString())
    }
    if (statusFilter.value !== 'all') params.set('status', statusFilter.value)
    params.set('pageNumber', String(pageNumber.value))
    params.set('pageSize', String(PAGE_SIZE))
    const res = await api.get<LogbookListResponse>(`/logbook?${params.toString()}`)
    items.value = reset ? res.data : [...items.value, ...res.data]
    total.value = res.total
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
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

function statusBadgeClass(status: LogbookEntryStatus): string {
  if (status === 'UNCONFIRMED') return 'bg-muted text-muted-foreground'
  return 'bg-emerald-500/20 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300'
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
</script>

<template>
  <AppLayout :title="t('nav.logbook')">
    <div class="space-y-4">
      <div class="flex flex-col lg:flex-row lg:items-start lg:gap-4 gap-2 mb-4">
        <div class="w-full lg:flex-1 lg:min-w-0 flex flex-col gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <DateTimePicker
              id="logbook-from"
              v-model="fromDate"
              :prefix="t('logbook.from')"
              class="w-full sm:w-52"
            />
            <DateTimePicker
              id="logbook-to"
              v-model="toDate"
              :prefix="t('logbook.to')"
              :min-date="fromDate || undefined"
              class="w-full sm:w-52"
            />
            <Select v-model="statusFilter">
              <SelectTrigger class="w-full sm:w-auto sm:min-w-[200px]" :aria-label="t('logbook.statusPrefix')">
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
          </div>
        </div>
        <div class="trac-top-actions lg:w-auto lg:shrink-0">
          <Button variant="outline" class="trac-page-action-btn" @click="showImportSheet = true">
            <FileUp class="h-4 w-4" />
            {{ t('logbook.importAdif') }}
          </Button>
          <Button variant="outline" class="trac-page-action-btn" @click="openCreate">
            <Plus class="h-4 w-4" />
            {{ t('logbook.addEntry') }}
          </Button>
        </div>
      </div>

      <p v-if="!isLoading && (total > 0 || items.length > 0)" class="text-sm text-muted-foreground">
        {{ items.length }}/{{ total }} {{ t('logbook.nameEntity') }}
      </p>
      <Separator />

      <!-- Loading -->
      <div v-if="isLoading" class="space-y-3">
        <div v-for="i in 5" :key="i" class="h-20 bg-muted rounded animate-pulse" />
      </div>

      <!-- Empty -->
      <div v-else-if="items.length === 0" class="py-8 text-center">
        <BookOpen class="h-10 w-10 mx-auto text-muted-foreground mb-3" aria-hidden="true" />
        <p class="text-sm text-muted-foreground mb-4">{{ t('logbook.empty') }}</p>
        <div class="flex items-center justify-center gap-2">
          <Button variant="outline" class="trac-page-action-btn" @click="openCreate">
            <Plus class="h-4 w-4" />
            {{ t('logbook.addEntry') }}
          </Button>
          <Button variant="outline" class="trac-page-action-btn" @click="showImportSheet = true">
            <FileUp class="h-4 w-4" />
            {{ t('logbook.importAdif') }}
          </Button>
        </div>
      </div>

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
              <td class="px-3 py-2 whitespace-nowrap">{{ formatDateTime(item.qsoAt, locale) }}</td>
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
                <span :class="['inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium', statusBadgeClass(item.status)]">
                  {{ t(statusLabelKey(item.status)) }}
                </span>
              </td>
              <td class="px-3 py-2">
                <div v-if="item.kind === 'entry' && item.status === 'UNCONFIRMED'" class="flex items-center gap-2">
                  <Button variant="ghost" size="icon" class="h-8 w-8" :aria-label="t('common.edit')" @click="openEdit(item)">
                    <Pencil class="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" class="h-8 w-8" :aria-label="t('common.delete')" @click="deletingEntry = item">
                    <Trash2 class="h-4 w-4" />
                  </Button>
                </div>
                <span v-else-if="item.kind === 'entry'" :title="t('logbook.lockedTooltip')" :aria-label="t('logbook.lockedTooltip')" role="img"><Lock class="h-4 w-4 text-muted-foreground" aria-hidden="true" /></span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Mobile cards -->
      <div class="space-y-3 md:hidden">
        <div v-for="item in items" :key="`${item.kind}-${item.id}`" class="rounded-lg border border-border/50 bg-background p-3 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="font-medium">{{ item.counterpartCallSign }}</div>
              <div class="text-xs text-muted-foreground">{{ formatDateTime(item.qsoAt, locale) }}</div>
            </div>
            <span :class="['inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium shrink-0', statusBadgeClass(item.status)]">
              {{ t(statusLabelKey(item.status)) }}
            </span>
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
              <Button variant="ghost" size="icon" class="h-8 w-8" :aria-label="t('common.edit')" @click="openEdit(item)">
                <Pencil class="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" class="h-8 w-8" :aria-label="t('common.delete')" @click="deletingEntry = item">
                <Trash2 class="h-4 w-4" />
              </Button>
            </div>
            <span v-else-if="item.kind === 'entry'" :title="t('logbook.lockedTooltip')" :aria-label="t('logbook.lockedTooltip')" role="img"><Lock class="h-4 w-4 text-muted-foreground" aria-hidden="true" /></span>
          </div>
        </div>
      </div>
      </template>

      <div v-if="hasMore && !isLoading" class="flex justify-center pt-4">
        <Button variant="outline" class="trac-load-more-btn" :disabled="isLoadingMore" @click="loadMore">
          <ChevronDown v-if="!isLoadingMore" class="h-4 w-4 mr-2" />
          {{ isLoadingMore ? t('common.loading') : t('common.loadMore') }}
        </Button>
      </div>

      <!-- Room above the mobile bottom navigation -->
      <div class="pb-16 lg:pb-0" aria-hidden="true" />
    </div>

    <Dialog :open="deletingEntry !== null" @update:open="(v: boolean) => { if (!v) deletingEntry = null }">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ t('common.delete') }}</DialogTitle>
          <DialogDescription>{{ t('logbook.deleteConfirm') }}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" :disabled="isDeleting" @click="deletingEntry = null">
            <X class="h-4 w-4" />
            {{ t('common.cancel') }}
          </Button>
          <Button variant="outline" class="trac-btn-destructive-outlined" :disabled="isDeleting" @click="handleDelete">
            <Trash2 class="h-4 w-4" />
            {{ isDeleting ? t('common.loading') : t('common.delete') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <LogbookEntrySheet v-model:open="showEntrySheet" :entry="editingEntry" @saved="fetchLogbook(true)" />
    <ImportAdifSheet v-model:open="showImportSheet" @imported="fetchLogbook(true)" />
  </AppLayout>
</template>
