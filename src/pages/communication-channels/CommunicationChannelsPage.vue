<script setup lang="ts">
import { computed, onMounted, ref, toRaw, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { TowerControl } from 'lucide-vue-next'
import EditCommChannelSheet from '@/components/infrastructure/EditCommChannelSheet.vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import PublicPageLayout from '@/components/layout/PublicPageLayout.vue'
import {
  AlertBanner,
  CommunicationChannelCard,
  CommunicationChannelCardSkeleton,
  ConfirmDialog,
  EmptyState,
  FilterBar,
  LoadMoreButton,
  SearchInput,
} from '@/components/shared'
import { useAsyncStaleGuard, usePersistedFilters } from '@/composables'
import { useAuthStore } from '@/stores/auth'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { formatCommunicationChannelLabel } from '@/lib/formatters'
import { buildTutorialContent } from '@/lib/tutorial-content'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import type { CommunicationChannel, CommunicationChannelListResponse } from '@/types/communication-channel'

interface UserMembership {
  branchId: string
  role: string
  status: string
}

const { t, locale } = useI18n()
const authStore = useAuthStore()
const userMemberships = ref<UserMembership[]>([])
const searchQuery = ref('')
const typeFilter = ref<string>('all')
const cityFilter = ref<string>('all')
const districtFilter = ref<string>('all')
const channels = ref<CommunicationChannel[]>([])
const allChannels = ref<CommunicationChannel[]>([])
const total = ref(0)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const loadFailed = ref(false)
const showTutorialDialog = ref(false)
const searchTimeout = ref<ReturnType<typeof setTimeout> | null>(null)
const tutorialContent = ref({ title: '', content: '' })
const tutorialTitle = ref('')
const page = ref(1)
const pageSize = 48
const hasMore = ref(true)

const channelsListGuard = useAsyncStaleGuard()

function canManageBranch(branchId: string): boolean {
  if (authStore.isSuperAdmin) return true
  return userMemberships.value.some(
    (m) =>
      m.branchId === branchId &&
      m.status === 'approved' &&
      (m.role === 'admin' || m.role === 'president')
  )
}

async function fetchUserMemberships() {
  if (!authStore.isAuthenticated) return
  try {
    const list = await api.get<UserMembership[]>('/users/me/memberships')
    userMemberships.value = list
  } catch {
    userMemberships.value = []
  }
}

const typeOptions = computed(() => [
  { value: 'all', label: t('communicationChannels.filterAllTypes') },
  { value: 'vhf_uhf_repeater', label: t('communicationChannels.types.vhf_uhf_repeater') },
  { value: 'echolink', label: t('communicationChannels.types.echolink') },
  { value: 'aprs', label: t('communicationChannels.types.aprs') },
])

const cityOptions = computed(() => {
  const cities = new Set(['all'])
  allChannels.value.forEach(i => {
    if (i.branch?.city) cities.add(i.branch.city)
  })
  return Array.from(cities).map(c => ({
    value: c,
    label: c === 'all' ? t('communicationChannels.filterAllCities') : c
  }))
})

const districtOptions = computed(() => {
  const districts = new Set(['all'])
  allChannels.value.forEach(i => {
    if (i.district) districts.add(i.district)
  })
  return Array.from(districts).map(d => ({
    value: d,
    label: d === 'all' ? t('communicationChannels.filterAllDistricts') : d
  }))
})

const filteredChannels = computed(() => {
  return channels.value.filter(i => {
    if (cityFilter.value !== 'all' && i.branch?.city !== cityFilter.value) return false
    if (districtFilter.value !== 'all' && i.district !== districtFilter.value) return false
    return true
  })
})

async function fetchChannels(append = false) {
  const token = append ? channelsListGuard.beginAppend() : channelsListGuard.beginReplace()
  if (append) {
    isLoadingMore.value = true
  } else {
    isLoading.value = true
    loadFailed.value = false
  }

  try {
    const params = new URLSearchParams()
    params.set('pageNumber', String(page.value))
    params.set('pageSize', String(pageSize))
    if (searchQuery.value.trim()) params.set('search', searchQuery.value.trim())
    if (typeFilter.value && typeFilter.value !== 'all') params.set('type', typeFilter.value)

    const response = await api.get<CommunicationChannelListResponse>(`/communication-channel?${params.toString()}`)

    if (!channelsListGuard.isCurrent(token)) {
      return
    }

    if (append) {
      channels.value = [...channels.value, ...response.data]
      allChannels.value = [...allChannels.value, ...response.data]
    } else {
      channels.value = response.data
      allChannels.value = response.data
    }

    total.value = response.total
    hasMore.value = channels.value.length < response.total
  } catch {
    if (!channelsListGuard.isCurrent(token)) {
      return
    }
    if (append) {
      toast.error(t('common.error'))
      return
    }
    channels.value = []
    allChannels.value = []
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

const loadMore = () => {
  page.value++
  fetchChannels(true)
}

const handleFilterChange = () => {
  page.value = 1
  fetchChannels()
}

const handleSearch = () => {
  if (searchTimeout.value) {
    clearTimeout(searchTimeout.value)
  }
  searchTimeout.value = setTimeout(() => {
    page.value = 1
    fetchChannels()
  }, 300)
}

usePersistedFilters('communicationChannels', { searchQuery, typeFilter, cityFilter, districtFilter })

watch(searchQuery, handleSearch)
watch(typeFilter, handleFilterChange)

watch([cityFilter, districtFilter], () => {
})

const selectedChannel = ref<CommunicationChannel | null>(null)
const isEditSheetOpen = ref(false)
const showDeleteDialog = ref(false)
const showDeactivateDialog = ref(false)
const isDeleting = ref(false)
const isDeactivating = ref(false)
const activeNetsCount = ref(0)
const isLoadingActiveNets = ref(false)

function openEditChannel(channel: CommunicationChannel) {
  selectedChannel.value = channel
  isEditSheetOpen.value = true
}

function openDeleteChannelDialog(channel: CommunicationChannel) {
  selectedChannel.value = channel
  showDeleteDialog.value = true
  isLoadingActiveNets.value = true
  api
    .get<{ count: number }>(`/communication-channel/${channel.id}/active-nets`)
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

function openDeactivateChannelDialog(channel: CommunicationChannel) {
  selectedChannel.value = channel
  showDeactivateDialog.value = true
  isLoadingActiveNets.value = true
  api
    .get<{ count: number }>(`/communication-channel/${channel.id}/active-nets`)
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

async function deleteChannel() {
  if (!selectedChannel.value || isDeleting.value) return
  if (activeNetsCount.value > 0) {
    toast.error(t('communicationChannels.cannotDeleteWithActiveNets', { count: activeNetsCount.value }))
    return
  }
  isDeleting.value = true
  try {
    await api.delete(`/communication-channel/${selectedChannel.value.id}`)
    await fetchChannels()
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
    await fetchChannels()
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
  } else {
    try {
      await api.patch(`/communication-channel/${channel.id}`, { isActive: true })
      await fetchChannels()
      toast.success(t('communicationChannels.activated'))
    } catch (e) {
      toast.error(translateError((e as ApiError).message))
    }
  }
}

function handleChannelUpdated() {
  void fetchChannels()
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
    .replace(/^### (.+)$/gm, '<h3 class="text-sm font-medium text-muted-foreground mt-3 mb-1">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-base font-semibold text-foreground mt-4 mb-1">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="text-lg font-bold mt-4 mb-2">$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code class="bg-muted px-1 py-0.5 rounded-md text-xs">$1</code>')
    .replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" target="_blank" rel="noopener" class="text-primary underline">$1</a>')
    .replace(/^- (.+)$/gm, '<li class="ml-4 leading-relaxed">$1</li>')
    .replace(/\n\n/g, '</p><p class="mt-2">')
    .replace(/\n/g, ' ')
}

onMounted(() => {
  fetchUserMemberships()
})
fetchChannels()
</script>

<template>
  <PublicPageLayout v-if="!authStore.isAuthenticated">
    <div class="space-y-4">
      <h1 class="text-2xl lg:text-3xl font-bold mb-4">
        {{ t('nav.communicationChannels').toLocaleUpperCase(locale) }}
      </h1>
      <FilterBar class="lg:w-1/2">
        <template #search>
          <SearchInput
            v-model="searchQuery"
            :placeholder="t('communicationChannels.searchPlaceholder')"
          />
        </template>
        <Select v-model="typeFilter">
          <SelectTrigger class="w-full sm:w-auto flex-1 min-w-30">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem
              v-for="opt in typeOptions"
              :key="opt.value"
              :value="opt.value"
            >
              {{ opt.label }}
            </SelectItem>
          </SelectContent>
        </Select>
        <Select v-model="cityFilter">
          <SelectTrigger class="w-full sm:w-auto flex-1 min-w-30">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="option in cityOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </SelectItem>
          </SelectContent>
        </Select>
        <Select v-model="districtFilter">
          <SelectTrigger class="w-full sm:w-auto flex-1 min-w-30">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="option in districtOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </SelectItem>
          </SelectContent>
        </Select>
      </FilterBar>

      <Separator />

      <div v-if="isLoading" class="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <CommunicationChannelCardSkeleton v-for="i in pageSize" :key="i" />
      </div>

      <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchChannels()" />
      <EmptyState v-else-if="filteredChannels.length === 0" :icon="TowerControl" :message="t('communicationChannels.noInfrastructure')" />

      <div v-else class="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <CommunicationChannelCard
          v-for="ch in filteredChannels"
          :key="ch.id"
          :channel="ch"
          :can-manage="false"
          @open-tutorial="openTutorial"
        />
      </div>

      <div v-if="!isLoading && !loadFailed" class="flex flex-wrap items-center justify-between gap-2 pt-4 pb-16 lg:pb-0">
        <p v-if="!isLoading && (total > 0 || filteredChannels.length > 0)" class="text-sm text-muted-foreground order-2 lg:order-1">
          {{ filteredChannels.length }}/{{ total }} {{ t('communicationChannels.nameEntity') }}
        </p>
        <div v-if="hasMore && !isLoading && cityFilter === 'all' && districtFilter === 'all'" class="order-1 lg:order-2 w-full lg:w-auto">
          <LoadMoreButton :loading="isLoadingMore" @load-more="loadMore" />
        </div>
      </div>
    </div>

    <Dialog :open="showTutorialDialog" @update:open="showTutorialDialog = $event">
      <DialogContent class="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader class="pr-8">
          <DialogTitle class="text-lg font-semibold leading-tight text-foreground">
            {{ tutorialTitle }}
          </DialogTitle>
          <DialogDescription class="sr-only">
            {{ t('communicationChannels.tutorialDescription') }}
          </DialogDescription>
        </DialogHeader>
        <div class="tutorial-content text-sm text-foreground" v-html="renderMarkdown(tutorialContent.content)" />
        <DialogFooter>
          <Button variant="outline" @click="showTutorialDialog = false">
            {{ t('common.close') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </PublicPageLayout>

  <AppLayout v-else :title="t('nav.communicationChannels').toLocaleUpperCase(locale)">
    <div class="space-y-4">
      <FilterBar class="lg:w-1/2">
        <template #search>
          <SearchInput
            v-model="searchQuery"
            :placeholder="t('communicationChannels.searchPlaceholder')"
          />
        </template>
        <Select v-model="typeFilter">
          <SelectTrigger class="w-full sm:w-auto flex-1 min-w-30">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem
              v-for="opt in typeOptions"
              :key="opt.value"
              :value="opt.value"
            >
              {{ opt.label }}
            </SelectItem>
          </SelectContent>
        </Select>
        <Select v-model="cityFilter">
          <SelectTrigger class="w-full sm:w-auto flex-1 min-w-30">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="option in cityOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </SelectItem>
          </SelectContent>
        </Select>
        <Select v-model="districtFilter">
          <SelectTrigger class="w-full sm:w-auto flex-1 min-w-30">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="option in districtOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </SelectItem>
          </SelectContent>
        </Select>
      </FilterBar>

      <Separator />

      <div v-if="isLoading" class="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <CommunicationChannelCardSkeleton v-for="i in pageSize" :key="i" />
      </div>

      <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchChannels()" />
      <EmptyState v-else-if="filteredChannels.length === 0" :icon="TowerControl" :message="t('communicationChannels.noInfrastructure')" />

      <div v-else class="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <CommunicationChannelCard
          v-for="ch in filteredChannels"
          :key="ch.id"
          :channel="ch"
          :can-manage="canManageBranch(ch.branchId)"
          @edit="openEditChannel"
          @delete="openDeleteChannelDialog"
          @toggle-status="(ch) => ch.isActive ? openDeactivateChannelDialog(ch) : toggleChannelStatus(ch)"
          @open-tutorial="openTutorial"
        />
      </div>

      <div v-if="!isLoading && !loadFailed" class="flex flex-wrap items-center justify-between gap-2 pt-4 pb-16 lg:pb-0">
        <p v-if="!isLoading && (total > 0 || filteredChannels.length > 0)" class="text-sm text-muted-foreground order-2 lg:order-1">
          {{ filteredChannels.length }}/{{ total }} {{ t('communicationChannels.nameEntity') }}
        </p>
        <div v-if="hasMore && !isLoading && cityFilter === 'all' && districtFilter === 'all'" class="order-1 lg:order-2 w-full lg:w-auto">
          <LoadMoreButton :loading="isLoadingMore" @load-more="loadMore" />
        </div>
      </div>
    </div>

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

    <Dialog :open="showTutorialDialog" @update:open="showTutorialDialog = $event">
      <DialogContent class="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader class="pr-8">
          <DialogTitle class="text-lg font-semibold leading-tight text-foreground">
            {{ tutorialTitle }}
          </DialogTitle>
          <DialogDescription class="sr-only">
            {{ t('communicationChannels.tutorialDescription') }}
          </DialogDescription>
        </DialogHeader>
        <div class="tutorial-content text-sm text-foreground" v-html="renderMarkdown(tutorialContent.content)" />
        <DialogFooter>
          <Button variant="outline" @click="showTutorialDialog = false">
            {{ t('common.close') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </AppLayout>
</template>
