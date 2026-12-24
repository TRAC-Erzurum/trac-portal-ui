<script setup lang="ts">
import { computed, ref, toRaw, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { createReusableTemplate } from '@vueuse/core'
import { TowerControl } from 'lucide-vue-next'
import ChannelDetailSheet from '@/components/infrastructure/ChannelDetailSheet.vue'
import ChannelRow from '@/components/infrastructure/ChannelRow.vue'
import EditCommChannelSheet from '@/components/infrastructure/EditCommChannelSheet.vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import PublicPageLayout from '@/components/layout/PublicPageLayout.vue'
import {
  AlertBanner,
  ConfirmDialog,
  DetailSheet,
  EmptyState,
  ListCountLine,
  ListGroupHeader,
  ListRowSkeleton,
  ListToolbar,
  LoadMoreButton,
  type ListShortcut,
} from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAsyncStaleGuard, useListQuery } from '@/composables'
import { useAuthStore } from '@/stores/auth'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { facetCount, facetOptions, groupConsecutive, withFacetCounts, type FilterOption, type ListFilter } from '@/lib/filters'
import { formatCommunicationChannelLabel } from '@/lib/formatters'
import { INACTIVE_TONE } from '@/lib/status-tones'
import { buildTutorialContent } from '@/lib/tutorial-content'
import type { CommunicationChannel, CommunicationChannelListResponse } from '@/types/communication-channel'
import type { Facets } from '@/types/facets'

interface UserMembership {
  branchId: string
  role: string
  status: string
}

const [DefineContent, ReuseContent] = createReusableTemplate()

const { t } = useI18n()
const authStore = useAuthStore()
const userMemberships = ref<UserMembership[]>([])

const { state, applied, params, set } = useListQuery(
  { search: '', type: '', city: '', district: '', active: '', sort: 'type' },
  {
    allowed: {
      type: ['vhf_uhf_repeater', 'echolink', 'aprs'],
      active: ['true', 'false'],
      sort: ['type', 'name', 'city'],
    },
  },
)

const channels = ref<CommunicationChannel[]>([])
const facets = ref<Facets>({})
const total = ref(0)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const loadMoreFailed = ref(false)
const loadFailed = ref(false)
const page = ref(1)
const pageSize = 48
const hasMore = ref(true)

const selectedChannel = ref<CommunicationChannel | null>(null)
const isDetailSheetOpen = ref(false)
const isEditSheetOpen = ref(false)
const showDeleteDialog = ref(false)
const showDeactivateDialog = ref(false)
const showTutorialDialog = ref(false)
const tutorialContent = ref({ title: '', content: '' })
const tutorialTitle = ref('')
const isDeleting = ref(false)
const isDeactivating = ref(false)
const activeNetsCount = ref(0)
const isLoadingActiveNets = ref(false)

const channelsListGuard = useAsyncStaleGuard()

function canManageBranch(branchId: string): boolean {
  if (!authStore.isAuthenticated) return false
  if (authStore.isSuperAdmin) return true
  return userMemberships.value.some(
    (m) =>
      m.branchId === branchId &&
      m.status === 'approved' &&
      (m.role === 'admin' || m.role === 'president'),
  )
}

async function fetchUserMemberships() {
  if (!authStore.isAuthenticated) {
    userMemberships.value = []
    return
  }
  try {
    userMemberships.value = await api.get<UserMembership[]>('/users/me/memberships')
  } catch {
    userMemberships.value = []
  }
}

function withSelectedFallback(options: FilterOption[], selectedValue: string): FilterOption[] {
  if (!selectedValue || options.some((o) => o.value === selectedValue)) return options
  return [...options, { value: selectedValue, label: selectedValue }]
}

const typeBaseOptions = computed<FilterOption[]>(() => [
  { value: 'vhf_uhf_repeater', label: t('communicationChannels.types.vhf_uhf_repeater') },
  { value: 'echolink', label: t('communicationChannels.types.echolink') },
  { value: 'aprs', label: t('communicationChannels.types.aprs') },
])

const filters = computed<ListFilter[]>(() => [
  {
    key: 'type',
    label: t('list.filter.type'),
    value: state.type,
    options: [
      { value: '', label: t('list.all') },
      ...withFacetCounts(typeBaseOptions.value, facets.value, 'type'),
    ],
  },
  {
    key: 'city',
    label: t('list.filter.city'),
    value: state.city,
    options: withSelectedFallback(
      [{ value: '', label: t('list.all') }, ...facetOptions(facets.value, 'city')],
      state.city,
    ),
  },
  {
    key: 'district',
    label: t('list.filter.district'),
    value: state.district,
    collapses: true,
    options: withSelectedFallback(
      [{ value: '', label: t('list.all') }, ...facetOptions(facets.value, 'district')],
      state.district,
    ),
  },
])

const sortOptions = computed<FilterOption[]>(() => [
  { value: 'type', label: t('list.sortBy.type') },
  { value: 'name', label: t('list.sortBy.name') },
  { value: 'city', label: t('list.sortBy.city') },
])

const inactiveCount = computed(() => facetCount(facets.value, 'active', 'false'))

const shortcut = computed<ListShortcut>(() => ({
  key: 'active',
  value: 'false',
  current: state.active,
  count: inactiveCount.value,
  label: t('list.shortcut.inactive', { count: inactiveCount.value }),
  tone: INACTIVE_TONE,
}))

const isGrouped = computed(() => applied.value.sort === 'type')
const groupedChannels = computed(() => groupConsecutive(channels.value, (ch) => ch.type))

async function fetchChannels(append = false) {
  const token = append ? channelsListGuard.beginAppend() : channelsListGuard.beginReplace()
  loadMoreFailed.value = false
  if (append) {
    isLoadingMore.value = true
  } else {
    isLoading.value = true
    loadFailed.value = false
  }

  try {
    const query = new URLSearchParams()
    query.set('pageNumber', String(page.value))
    query.set('pageSize', String(pageSize))
    for (const [key, value] of Object.entries(params.value)) {
      if (value) query.set(key, value)
    }

    const response = await api.get<CommunicationChannelListResponse>(`/communication-channel?${query.toString()}`)

    if (!channelsListGuard.isCurrent(token)) return

    if (append) {
      channels.value = [...channels.value, ...response.data]
    } else {
      channels.value = response.data
      facets.value = response.facets ?? {}
    }

    total.value = response.total
    hasMore.value = channels.value.length < response.total
  } catch {
    if (!channelsListGuard.isCurrent(token)) return
    if (append) {
      page.value--
      loadMoreFailed.value = true
      return
    }
    channels.value = []
    facets.value = {}
    total.value = 0
    hasMore.value = false
    loadFailed.value = true
  } finally {
    if (channelsListGuard.isCurrent(token)) {
      isLoading.value = false
      isLoadingMore.value = false
    }
  }
}

function loadMore() {
  page.value++
  void fetchChannels(true)
}

function reloadFromStart() {
  page.value = 1
  return fetchChannels()
}

function openChannelDetail(channel: CommunicationChannel) {
  selectedChannel.value = channel
  isDetailSheetOpen.value = true
}

function openEditChannel(channel: CommunicationChannel) {
  selectedChannel.value = channel
  isEditSheetOpen.value = true
}

function fetchActiveNetsCount(channelId: string) {
  isLoadingActiveNets.value = true
  api
    .get<{ count: number }>(`/communication-channel/${channelId}/active-nets`)
    .then((res) => {
      activeNetsCount.value = res.count ?? 0
    })
    .catch(() => {
      activeNetsCount.value = 0
    })
    .finally(() => {
      isLoadingActiveNets.value = false
    })
}

function openDeleteChannelDialog(channel: CommunicationChannel) {
  selectedChannel.value = channel
  showDeleteDialog.value = true
  fetchActiveNetsCount(channel.id)
}

function openDeactivateChannelDialog(channel: CommunicationChannel) {
  selectedChannel.value = channel
  showDeactivateDialog.value = true
  fetchActiveNetsCount(channel.id)
}

async function deleteChannel() {
  if (!selectedChannel.value || isDeleting.value) return
  if (activeNetsCount.value > 0) {
    toast.error(t('communicationChannels.cannotDeleteWithActiveNets', { count: activeNetsCount.value }))
    return
  }
  isDeleting.value = true
  try {
    await api.delete(`/communication-channel/${selectedChannel.value.id}`)
    await reloadFromStart()
    toast.success(t('communicationChannels.deleteSuccess'))
    showDeleteDialog.value = false
    activeNetsCount.value = 0
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isDeleting.value = false
  }
}

async function confirmDeactivateChannel() {
  if (!selectedChannel.value || isDeactivating.value) return
  isDeactivating.value = true
  try {
    await api.patch(`/communication-channel/${selectedChannel.value.id}`, { isActive: false })
    await reloadFromStart()
    toast.success(t('communicationChannels.deactivated'))
    showDeactivateDialog.value = false
    activeNetsCount.value = 0
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isDeactivating.value = false
  }
}

async function toggleChannelStatus(channel: CommunicationChannel) {
  if (channel.isActive) {
    openDeactivateChannelDialog(channel)
    return
  }
  try {
    await api.patch(`/communication-channel/${channel.id}`, { isActive: true })
    await reloadFromStart()
    toast.success(t('communicationChannels.activated'))
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  }
}

function handleChannelUpdated() {
  void reloadFromStart()
}

function openTutorial(channel: CommunicationChannel) {
  const plain = JSON.parse(JSON.stringify(toRaw(channel))) as Record<string, unknown>
  tutorialContent.value = buildTutorialContent(plain, t)
  tutorialTitle.value = formatCommunicationChannelLabel({ communicationChannel: channel })
  showTutorialDialog.value = true
}

const renderMarkdown = (content: string) => {
  if (!content) return ''
  return content
    .replace(/^### (.+)$/gm, '<h4 class="text-sm font-medium text-muted-foreground mt-3 mb-1">$1</h4>')
    .replace(/^## (.+)$/gm, '<h3 class="text-base font-semibold text-foreground mt-4 mb-1">$1</h3>')
    // One level down: the page already has its h1.
    .replace(/^# (.+)$/gm, '<h2 class="text-lg font-bold mt-4 mb-2">$1</h2>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code class="bg-muted px-1 py-0.5 rounded-md text-xs">$1</code>')
    .replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" target="_blank" rel="noopener" class="text-primary underline">$1</a>')
    .replace(/^- (.+)$/gm, '<li class="ml-4 leading-relaxed">$1</li>')
    .replace(/\n\n/g, '</p><p class="mt-2">')
    .replace(/\n/g, ' ')
}

watch(
  () => authStore.isAuthenticated,
  () => {
    void fetchUserMemberships()
  },
  { immediate: true },
)

watch(
  params,
  () => {
    void reloadFromStart()
  },
  { immediate: true },
)
</script>

<template>
  <DefineContent>
    <div class="space-y-4">
      <h1 v-if="!authStore.isAuthenticated" class="text-2xl font-bold lg:text-3xl">
        {{ t('nav.communicationChannels') }}
      </h1>

      <ListToolbar
        v-model:search="state.search"
        :search-placeholder="t('list.search.channel')"
        :filters="filters"
        :total="total"
        :entity="t('list.entity.channel')"
        @change="set"
      />

      <ListCountLine
        :shown="channels.length"
        :total="total"
        :entity="t('list.entity.channel')"
        :loading="isLoading"
        :shortcut="shortcut"
        :sort="state.sort"
        :sort-options="sortOptions"
        @change="set"
      />

      <ListRowSkeleton v-if="isLoading" :count="6" />

      <EmptyState v-else-if="loadFailed" variant="error" @retry="reloadFromStart()" />
      <EmptyState v-else-if="channels.length === 0" :icon="TowerControl" :message="t('communicationChannels.noInfrastructure')" />

      <div v-else-if="isGrouped" class="flex flex-col">
        <template v-for="group in groupedChannels" :key="group.key">
          <ListGroupHeader
            :label="t(`communicationChannels.types.${group.key}`)"
            :count="facets.type ? facetCount(facets, 'type', group.key) : undefined"
          />
          <ChannelRow
            v-for="ch in group.items"
            :key="ch.id"
            :channel="ch"
            :can-manage="canManageBranch(ch.branchId)"
            @select="openChannelDetail"
            @edit="openEditChannel"
            @delete="openDeleteChannelDialog"
            @toggle-status="toggleChannelStatus"
            @open-tutorial="openTutorial"
          />
        </template>
      </div>

      <div v-else class="flex flex-col">
        <ChannelRow
          v-for="ch in channels"
          :key="ch.id"
          :channel="ch"
          :can-manage="canManageBranch(ch.branchId)"
          @select="openChannelDetail"
          @edit="openEditChannel"
          @delete="openDeleteChannelDialog"
          @toggle-status="toggleChannelStatus"
          @open-tutorial="openTutorial"
        />
      </div>

      <div v-if="hasMore && !isLoading && !loadFailed" class="pt-4 pb-16 lg:pb-0">
        <LoadMoreButton :loading="isLoadingMore" :failed="loadMoreFailed" @load-more="loadMore" />
      </div>
    </div>
  </DefineContent>

  <PublicPageLayout v-if="!authStore.isAuthenticated">
    <ReuseContent />

    <ChannelDetailSheet
      v-model:open="isDetailSheetOpen"
      :channel="selectedChannel"
      :can-manage="false"
      @open-tutorial="openTutorial"
    />

    <DetailSheet
      v-model:open="showTutorialDialog"
      :title="tutorialTitle"
      :description="t('communicationChannels.tutorialDescription')"
      size="md"
    >
      <div class="tutorial-content text-sm text-foreground wrap-anywhere" v-html="renderMarkdown(tutorialContent.content)" />
      <template #footer="{ close }">
        <Button variant="outline" @click="close">
          {{ t('common.close') }}
        </Button>
      </template>
    </DetailSheet>
  </PublicPageLayout>

  <AppLayout v-else :title="t('nav.communicationChannels')">
    <ReuseContent />

    <ChannelDetailSheet
      v-model:open="isDetailSheetOpen"
      :channel="selectedChannel"
      :can-manage="selectedChannel ? canManageBranch(selectedChannel.branchId) : false"
      @edit="openEditChannel"
      @delete="openDeleteChannelDialog"
      @toggle-status="toggleChannelStatus"
      @open-tutorial="openTutorial"
    />

    <EditCommChannelSheet
      v-if="selectedChannel"
      :open="isEditSheetOpen"
      :channel="selectedChannel"
      :branch-city="selectedChannel.branch?.city"
      @update:open="isEditSheetOpen = $event"
      @updated="handleChannelUpdated"
    />

    <ConfirmDialog
      v-model:open="showDeleteDialog"
      :title="t('communicationChannels.deleteConfirmTitle')"
      :description="isLoadingActiveNets ? undefined : t('communicationChannels.deleteConfirmDescription')"
      :confirm-label="t('common.delete')"
      destructive
      :loading="isDeleting"
      :confirm-disabled="activeNetsCount > 0"
      @confirm="deleteChannel"
    >
      <Skeleton v-if="isLoadingActiveNets" class="h-4 w-3/4" />
      <AlertBanner
        v-if="!isLoadingActiveNets && activeNetsCount > 0"
        tone="warning"
        size="sm"
        :message="t('communicationChannels.cannotDeleteWithActiveNets', { count: activeNetsCount })"
      />
    </ConfirmDialog>

    <ConfirmDialog
      v-model:open="showDeactivateDialog"
      :title="t('communicationChannels.deactivateConfirmTitle')"
      :description="isLoadingActiveNets ? undefined : t('communicationChannels.deactivateConfirmDescription')"
      :confirm-label="t('communicationChannels.deactivate')"
      :loading="isDeactivating"
      @confirm="confirmDeactivateChannel"
    >
      <Skeleton v-if="isLoadingActiveNets" class="h-4 w-3/4" />
      <AlertBanner
        v-if="!isLoadingActiveNets && activeNetsCount > 0"
        tone="warning"
        size="sm"
        :message="t('communicationChannels.activeNetsWarning', { count: activeNetsCount })"
      />
    </ConfirmDialog>

    <DetailSheet
      v-model:open="showTutorialDialog"
      :title="tutorialTitle"
      :description="t('communicationChannels.tutorialDescription')"
      size="md"
    >
      <div class="tutorial-content text-sm text-foreground wrap-anywhere" v-html="renderMarkdown(tutorialContent.content)" />
      <template #footer="{ close }">
        <Button variant="outline" @click="close">
          {{ t('common.close') }}
        </Button>
      </template>
    </DetailSheet>
  </AppLayout>
</template>
