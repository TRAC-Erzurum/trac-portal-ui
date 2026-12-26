<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { EmptyState, ListCountLine, ListGroupHeader, ListRowSkeleton, ListToolbar, LoadMoreButton } from '@/components/shared'
import SchedulerRow from '@/components/nets/SchedulerRow.vue'
import type { SchedulerPlanListState } from '@/composables'
import { facetCount, groupConsecutive } from '@/lib/filters'
import { useAuthStore } from '@/stores/auth'
import type { NetSchedulerStatus } from '@/types/net-scheduler'

/** The plan list of a Plan tab (#187, D93). `list` comes from `useSchedulerPlanList` in the page. */
const props = defineProps<{ list: SchedulerPlanListState }>()
const emit = defineEmits<{ edit: [id: string] }>()
const { t } = useI18n()
const authStore = useAuthStore()

const GROUP_LABEL_KEY: Record<NetSchedulerStatus, string> = {
  active: 'scheduler.groupActive',
  paused: 'scheduler.groupPaused',
  ended: 'scheduler.groupEnded',
}
// The API orders by status group (active, paused, ended), so consecutive grouping is enough.
const groups = computed(() => groupConsecutive(props.list.items, (item) => item.status ?? 'active'))
</script>

<template>
  <div class="space-y-4">
    <p class="text-xs text-muted-foreground">{{ t('scheduler.sectionSubtitle') }}</p>
    <ListToolbar :search="list.search" :search-placeholder="t('list.search.plan')" :filters="list.filters" :total="list.total ?? 0" :entity="t('list.entity.plan')" @update:search="list.setSearch" @change="list.setFilters" />
    <ListCountLine :shown="list.items.length" :total="list.total ?? 0" :entity="t('list.entity.plan')" :loading="list.isLoading" />

    <div v-if="list.isLoading" class="@container"><ListRowSkeleton :count="3" /></div>
    <EmptyState v-else-if="list.loadFailed" variant="error" @retry="list.refresh()" />
    <EmptyState v-else-if="list.items.length === 0" :message="t('common.noResults')" />
    <div v-else class="@container">
      <template v-for="group in groups" :key="group.key">
        <ListGroupHeader :label="t(GROUP_LABEL_KEY[group.key as NetSchedulerStatus])" :count="facetCount(list.facets, 'status', group.key)" />
        <SchedulerRow v-for="item in group.items" :key="item.id" :scheduler="item" :editable="authStore.canManageBranchPlans(item.branchId, item.branch?.isActive)" @edit="emit('edit', item.id)" @updated="list.refresh()" />
      </template>
    </div>
    <div v-if="list.hasMore && !list.isLoading" class="flex justify-center pt-4">
      <LoadMoreButton :loading="list.isLoadingMore" :failed="list.loadMoreFailed" @load-more="list.loadMore()" />
    </div>
  </div>
</template>
