<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChevronRight } from 'lucide-vue-next'
import { EmptyState, LoadMoreButton } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import SchedulerCard from '@/components/nets/SchedulerCard.vue'
import { useAsyncStaleGuard } from '@/composables'
import { api } from '@/lib/api'
import type { NetSchedulerStatus } from '@/types/net-scheduler'

interface Scheduler {
  id: string
  name: string
  startDate: string
  endDate?: string | null
  recurrence: string
  scheduledTime?: string
  status?: NetSchedulerStatus
  branch?: { name?: string; isHeadquarters?: boolean } | null
  branchCallSign?: { callSign?: string } | null
  callSign?: string | null
  operator?: { callSign?: string; fullName?: string } | null
  certificateTemplateId?: string | null
}

interface SchedulerPage {
  data: Scheduler[]
  total: number
  limit: number
  offset: number
}

/**
 * Collapsed section for paused and ended net plans (`status=inactive`).
 * `query` carries the parent's filters (branch, search) without status/limit/offset.
 * Bump `refreshKey` after any plan change so the section reloads.
 */
const props = defineProps<{
  query: string
  refreshKey: number
  showEditButton?: boolean
}>()

const emit = defineEmits<{
  edit: [id: string]
  updated: []
}>()

const { t } = useI18n()

const PAGE_SIZE = 6
const PANEL_ID = 'past-schedulers-panel'

const expanded = ref(false)
const total = ref(0)
const items = ref<Scheduler[]>([])
const hasMore = ref(false)
const isLoading = ref(false)
const isLoadingMore = ref(false)
const listLoaded = ref(false)

const totalGuard = useAsyncStaleGuard()
const listGuard = useAsyncStaleGuard()

const baseQuery = () => (props.query ? `${props.query}&` : '')

const fetchTotal = async () => {
  const token = totalGuard.beginReplace()
  try {
    const res = await api.get<SchedulerPage>(
      `/net-schedulers?${baseQuery()}status=inactive&limit=1&offset=0`,
    )
    if (!totalGuard.isCurrent(token)) return
    total.value = res.total
  } catch {
    if (!totalGuard.isCurrent(token)) return
    total.value = 0
  }
}

const loadFailed = ref(false)

const fetchList = async (append = false) => {
  const token = append ? listGuard.beginAppend() : listGuard.beginReplace()
  if (append) {
    isLoadingMore.value = true
  } else {
    loadFailed.value = false
    isLoading.value = true
  }
  try {
    const offset = append ? items.value.length : 0
    const res = await api.get<SchedulerPage>(
      `/net-schedulers?${baseQuery()}status=inactive&limit=${PAGE_SIZE}&offset=${offset}`,
    )
    if (!listGuard.isCurrent(token)) return
    items.value = append ? [...items.value, ...res.data] : res.data
    total.value = res.total
    hasMore.value = items.value.length < res.total
    listLoaded.value = true
  } catch {
    if (!listGuard.isCurrent(token)) return
    if (!append) {
      items.value = []
      loadFailed.value = true
    }
    hasMore.value = false
  } finally {
    if (listGuard.isCurrent(token)) {
      isLoading.value = false
      isLoadingMore.value = false
    }
  }
}

const toggle = () => {
  expanded.value = !expanded.value
  if (expanded.value && !listLoaded.value) fetchList()
}

watch(
  () => [props.query, props.refreshKey] as const,
  () => {
    listLoaded.value = false
    fetchTotal()
    if (expanded.value) fetchList()
  },
  { immediate: true },
)
</script>

<template>
  <div v-if="total > 0" class="mt-6">
    <Button
      type="button"
      variant="ghost"
      size="sm"
      class="-ml-2.5 text-muted-foreground hover:text-foreground"
      :aria-expanded="expanded"
      :aria-controls="PANEL_ID"
      @click="toggle"
    >
      <ChevronRight
        class="size-4 shrink-0 transition-transform"
        :class="{ 'rotate-90': expanded }"
        aria-hidden="true"
      />
      {{ t('scheduler.pastPlansSection', { total }) }}
    </Button>

    <div v-show="expanded" :id="PANEL_ID" class="mt-3">
      <div v-if="isLoading" class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
        <Skeleton v-for="i in 3" :key="i" class="h-32 rounded-lg" />
      </div>
      <EmptyState v-else-if="loadFailed" compact variant="error" @retry="fetchList()" />
      <EmptyState v-else-if="items.length === 0" compact :message="t('common.noResults')" />
      <div v-else class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
        <SchedulerCard
          v-for="s in items"
          :key="s.id"
          :scheduler="s"
          :show-edit-button="showEditButton"
          @edit="emit('edit', $event)"
          @updated="emit('updated')"
        />
      </div>
      <div v-if="!isLoading && !loadFailed" class="flex flex-wrap items-center justify-between gap-2 pt-4 pb-4">
        <p v-if="items.length > 0" class="text-sm text-muted-foreground order-2 lg:order-1">
          {{ items.length }}/{{ total }} {{ t('scheduler.name') }}
        </p>
        <div v-if="hasMore" class="order-1 lg:order-2 w-full lg:w-auto">
          <LoadMoreButton :loading="isLoadingMore" @load-more="fetchList(true)" />
        </div>
      </div>
    </div>
  </div>
</template>
