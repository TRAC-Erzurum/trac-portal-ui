<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import { Send } from 'lucide-vue-next'
import AppLayout from '@/components/layout/AppLayout.vue'
import { Button } from '@/components/ui/button'
import FeedbackDetailSheet from '@/components/feedback/FeedbackDetailSheet.vue'
import { EmptyState, LoadMoreButton, ListCountLine, ListRow, ListRowSkeleton, ListToolbar } from '@/components/shared'
import { useAsyncStaleGuard, useFormat, useListQuery } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import type {
  FeedbackCategory,
  FeedbackForwardPendingResult,
  FeedbackGithubStatus,
  FeedbackListResponse,
  FeedbackRecord,
} from '@/types/feedback'
import type { Facets } from '@/types/facets'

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
const query = useListQuery({ category: '', githubStatus: '', sort: 'newest' }, {
  allowed: { category: ['', ...CATEGORIES], githubStatus: ['', ...GITHUB_STATUSES], sort: ['newest', 'oldest'] },
})
const { state } = query
const facets = ref<Facets>({})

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
    Object.entries(query.applied.value).forEach(([key, value]) => { if (key !== 'sort' && value) params.set(key, value) })
    params.set('sort', query.applied.value.sort)

    const response = await api.get<FeedbackListResponse>(`/feedback?${params.toString()}`)
    if (!listGuard.isCurrent(token)) return

    items.value = append ? [...items.value, ...response.data] : response.data
    total.value = response.total
    if (!append) facets.value = response.facets ?? {}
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

watch(query.params, () => {
  fetchFeedback()
})

onMounted(() => {
  fetchFeedback()
})

const categoryOptions = computed(() => CATEGORIES.map((value) => ({ value, label: t(`feedback.categories.${value}.title`), count: facets.value.category?.find((f) => f.value === value)?.count })))
const statusOptions = computed(() => GITHUB_STATUSES.map((value) => ({ value, label: t(`feedback.admin.status.${value}`), count: facets.value.githubStatus?.find((f) => f.value === value)?.count })))
const sortOptions = computed(() => [{ value: 'newest', label: t('list.p7.sort.newest') }, { value: 'oldest', label: t('list.p7.sort.oldest') }])
</script>

<template>
  <AppLayout :title="t('nav.feedback')">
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

    <div class="space-y-4">
      <ListToolbar :total="total" :entity="t('list.p7.feedback')" :filters="[
        { key: 'category', label: t('feedback.admin.categoryFilter'), value: state.category, options: categoryOptions, defaultValue: '' },
        { key: 'githubStatus', label: t('feedback.admin.statusFilter'), value: state.githubStatus, options: statusOptions, defaultValue: '' },
      ]" @change="query.set">
      </ListToolbar>
      <ListCountLine :total="total" :shown="items.length" :entity="t('list.p7.feedback')" :loading="isLoading || loadFailed" :shortcut="{ key: 'githubStatus', value: 'failed', current: state.githubStatus, count: facets.githubStatus?.find((f) => f.value === 'failed')?.count ?? 0, label: t('list.p7.failedCount', { count: facets.githubStatus?.find((f) => f.value === 'failed')?.count ?? 0 }), tone: 'danger' }" :sort="state.sort" :sort-options="sortOptions" @change="query.set" />

      <div v-if="isLoading" aria-busy="true">
        <ListRowSkeleton :count="6" />
      </div>

      <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchFeedback()" />

      <EmptyState v-else-if="items.length === 0" :message="t('feedback.admin.empty')" />

      <div v-else>
        <ListRow
          v-for="item in items"
          :key="item.id"
          :title="item.summary"
          :subtitle="`${t(`feedback.categories.${item.category}.title`)} · ${item.callSign || '—'} · ${dateTime(item.createdAt)}`"
          :status="item.githubStatus === 'sent' ? [] : [{ label: t(`feedback.admin.status.${item.githubStatus}`), tone: item.githubStatus === 'failed' ? 'danger' : item.githubStatus === 'pending' ? 'warning' : 'neutral' }]"
          clickable
          @select="openRecord(item)"
        >
        </ListRow>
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
