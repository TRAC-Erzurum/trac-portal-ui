<script setup lang="ts">
import { filterChip } from '@/lib/filters'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import { Send } from 'lucide-vue-next'
import AppLayout from '@/components/layout/AppLayout.vue'
import FeedbackDetailSheet from '@/components/feedback/FeedbackDetailSheet.vue'
import FeedbackGithubStatusBadge from '@/components/feedback/FeedbackGithubStatusBadge.vue'
import { EmptyState, FilterBar, LoadMoreButton, StatusBadge } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useAsyncStaleGuard, useFormat } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import type {
  FeedbackCategory,
  FeedbackForwardPendingResult,
  FeedbackGithubStatus,
  FeedbackListResponse,
  FeedbackRecord,
} from '@/types/feedback'
import { Card } from '@/components/ui/card'

const PAGE_SIZE = 50
const CATEGORIES: FeedbackCategory[] = ['bug', 'enhancement', 'improvement', 'question', 'security']
const GITHUB_STATUSES: FeedbackGithubStatus[] = ['pending', 'sent', 'failed', 'skipped']

const { t } = useI18n()
const { dateTime } = useFormat()
const route = useRoute()
const router = useRouter()

const items = ref<FeedbackRecord[]>([])
const total = ref(0)
const hasMore = ref(false)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const loadFailed = ref(false)
const isForwardingPending = ref(false)
const categoryFilter = ref<FeedbackCategory | 'all'>('all')
const statusFilter = ref<FeedbackGithubStatus | 'all'>('all')

const listGuard = useAsyncStaleGuard()

/** The detail sheet is driven by the URL: `/admin/feedback/:id`. */
const selectedId = computed(() => (typeof route.params.id === 'string' ? route.params.id : null))

async function fetchFeedback(append = false) {
  const token = append ? listGuard.beginAppend() : listGuard.beginReplace()
  if (append) {
    isLoadingMore.value = true
  } else {
    isLoading.value = true
    loadFailed.value = false
  }

  try {
    const params = new URLSearchParams({
      limit: String(PAGE_SIZE),
      offset: String(append ? items.value.length : 0),
    })
    if (categoryFilter.value !== 'all') params.set('category', categoryFilter.value)
    if (statusFilter.value !== 'all') params.set('githubStatus', statusFilter.value)

    const response = await api.get<FeedbackListResponse>(`/feedback?${params.toString()}`)
    if (!listGuard.isCurrent(token)) return

    items.value = append ? [...items.value, ...response.data] : response.data
    total.value = response.total
    hasMore.value = items.value.length < response.total
  } catch (e) {
    if (!listGuard.isCurrent(token)) return
    if (append) toast.error(translateError((e as ApiError).message))
    else {
      items.value = []
      total.value = 0
      hasMore.value = false
      loadFailed.value = true
    }
  } finally {
    if (listGuard.isCurrent(token)) {
      isLoading.value = false
      isLoadingMore.value = false
    }
  }
}

async function forwardPending() {
  if (isForwardingPending.value) return
  isForwardingPending.value = true
  try {
    const result = await api.post<FeedbackForwardPendingResult>('/feedback/forward-pending')
    toast.success(
      t('feedback.admin.forwardPendingDone', {
        processed: result.processed,
        sent: result.sent,
        failed: result.failed,
      }),
    )
    await fetchFeedback()
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isForwardingPending.value = false
  }
}

function openRecord(item: FeedbackRecord) {
  router.push({ name: 'admin-feedback-detail', params: { id: item.id } })
}

function onSheetOpenChange(open: boolean) {
  if (!open) router.push({ name: 'admin-feedback' })
}

function onRecordUpdated(updated: FeedbackRecord) {
  items.value = items.value.map((item) => (item.id === updated.id ? updated : item))
}

watch([categoryFilter, statusFilter], () => {
  fetchFeedback()
})

onMounted(() => {
  fetchFeedback()
})

const activeFilters = computed(() => [
  ...filterChip('category', categoryFilter, 'all', (v) => t(`feedback.categories.${v}.title`)),
  ...filterChip('status', statusFilter, 'all', (v) => t(`feedback.admin.status.${v}`)),
])
</script>

<template>
  <AppLayout :title="t('nav.feedback')">
    <div class="space-y-4">
      <FilterBar :filters="activeFilters">
        <Select v-model="categoryFilter">
          <SelectTrigger :aria-label="t('feedback.admin.categoryFilter')">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{{ t('feedback.admin.all') }}</SelectItem>
            <SelectItem v-for="category in CATEGORIES" :key="category" :value="category">
              {{ t(`feedback.categories.${category}.title`) }}
            </SelectItem>
          </SelectContent>
        </Select>
        <Select v-model="statusFilter">
          <SelectTrigger :aria-label="t('feedback.admin.statusFilter')">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{{ t('feedback.admin.all') }}</SelectItem>
            <SelectItem v-for="status in GITHUB_STATUSES" :key="status" :value="status">
              {{ t(`feedback.admin.status.${status}`) }}
            </SelectItem>
          </SelectContent>
        </Select>

        <template #actions>
          <Button
            variant="outline"
            :loading="isForwardingPending"
            @click="forwardPending"
          >
            <Send class="size-4" aria-hidden="true" />
            {{ t('feedback.admin.forwardPending') }}
          </Button>
        </template>
      </FilterBar>

      <p v-if="!isLoading && !loadFailed" class="text-sm text-muted-foreground">
        {{ items.length }}/{{ total }} {{ t('feedback.admin.countLabel') }}
      </p>

      <Separator />

      <div v-if="isLoading" class="grid grid-cols-1 lg:grid-cols-3 gap-3" aria-busy="true">
        <Card v-for="i in 6" :key="i">
          <Skeleton class="h-5 w-48 max-w-full" />
          <Skeleton class="h-4 w-32" />
          <Skeleton class="h-5 w-20" />
        </Card>
      </div>

      <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchFeedback()" />

      <EmptyState v-else-if="items.length === 0" :message="t('feedback.admin.empty')" />

      <div v-else class="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <Card
          v-for="item in items"
          :key="item.id"
        >
          <button
            type="button"
            class="block w-full text-left space-y-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            @click="openRecord(item)"
          >
            <div class="flex items-start justify-between gap-3">
              <span class="block font-medium break-words min-w-0">{{ item.summary }}</span>
              <StatusBadge class="shrink-0">{{ t(`feedback.categories.${item.category}.title`) }}</StatusBadge>
            </div>
            <span class="block text-xs text-muted-foreground">
              {{ dateTime(item.createdAt) }}
              <span aria-hidden="true">·</span>
              <span class="font-mono">{{ item.callSign || '—' }}</span>
            </span>
          </button>

          <div class="flex flex-wrap items-center gap-2">
            <FeedbackGithubStatusBadge
              :status="item.githubStatus"
              :issue-number="item.githubIssueNumber"
              :issue-url="item.githubIssueUrl"
            />
          </div>
        </Card>
      </div>

      <div v-if="hasMore && !isLoading" class="pt-4 pb-16 lg:pb-0">
        <LoadMoreButton :loading="isLoadingMore" @load-more="fetchFeedback(true)" />
      </div>

      <FeedbackDetailSheet
        :open="!!selectedId"
        :feedback-id="selectedId"
        @update:open="onSheetOpenChange"
        @updated="onRecordUpdated"
      />
    </div>
  </AppLayout>
</template>
