<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref, toRaw } from 'vue'
import { useI18n } from 'vue-i18n'
import { Award, Building2, Package, Radio, TowerControl } from 'lucide-vue-next'
import AppLayout from '@/components/layout/AppLayout.vue'
import DashboardActiveDisasters from '@/components/dashboard/DashboardActiveDisasters.vue'
import DashboardSection from '@/components/dashboard/DashboardSection.vue'
import ActivityFeed from '@/components/dashboard/ActivityFeed.vue'
import NoOperatorBanner from '@/components/dashboard/NoOperatorBanner.vue'
import ProfileCard from '@/components/dashboard/ProfileCard.vue'
import DashboardCarousel from '@/components/dashboard/widgets/DashboardCarousel.vue'
import DashboardStatsWidget from '@/components/dashboard/widgets/DashboardStatsWidget.vue'
import { useAuthStore } from '@/stores/auth'
import { useBranchStore } from '@/stores/branch'
import { getUploadedFileUrl, useFormat } from '@/composables'
import EquipmentDetailSheet from '@/components/inventory/EquipmentDetailSheet.vue'
import { DetailSheet, EmptyState, ListRow, ListRowSkeleton, RowLinkButton, type ListRowStatus } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { NET_STATUS_TONE } from '@/lib/status-tones'
import BranchRow from '@/components/branches/BranchRow.vue'
import ChannelRow from '@/components/infrastructure/ChannelRow.vue'
import ChannelDetailSheet from '@/components/infrastructure/ChannelDetailSheet.vue'
import type { CommunicationChannel } from '@/types/communication-channel'
import { formatCommunicationChannelLabel } from '@/lib/formatters'
import { buildTutorialContent } from '@/lib/tutorial-content'
import CertificateViewer from '@/components/certificates/CertificateViewer.vue'
import { useCertificateAssets } from '@/composables/useCertificateAssets'
import { api, type ApiError } from '@/lib/api'

const MapPreviewWidget = defineAsyncComponent(
  () => import('@/components/dashboard/widgets/MapPreviewWidget.vue')
)

const ACTIVITY_PAGE_SIZE = 10

interface HomeNet {
  id: string
  name: string
  status: 'active' | 'pending' | 'completed'
  startedAt: string | null
  endedAt: string | null
  scheduledAt: string | null
  estimatedDurationMinutes: number | null
  durationMinutes: number | null
  attendeeCount: number
  certificateTemplateId: string | null
  branch: { id: string; name: string; isHeadquarters: boolean } | null
  branchCallSign: { id: string; callSign: string } | null
  callSign: string | null
}

interface BranchCarouselItem extends Record<string, unknown> {
  id: string
  name: string
  type: 'branch' | 'representative'
  isHeadquarters: boolean
  isActive: boolean
  callSigns: Array<{ id: string; callSign: string; isDefault: boolean }>
}

interface OperatorCertificateItem extends Record<string, unknown> {
  attendeeId: string
  netId: string
  netName: string
  netDate: string
  branchName: string
  imageUrl?: string | null
  certificateTemplateId: string
}

interface Activity {
  id: string
  type: string
  entityType: string
  entityId: string | null
  actorCallSign: string | null
  targetCallSign: string | null
  metadata: Record<string, unknown>
  createdAt: string
}

const { t } = useI18n()
const format = useFormat()

const isLoadingNets = ref(true)
const isLoadingInventory = ref(true)
const isLoadingChannels = ref(true)
const isLoadingCertificates = ref(true)
const isCertificateEndpointUnavailable = ref(false)

const homeNets = ref<HomeNet[]>([])

// Home net rows show no operator field: /dashboard/nets/home does not return the operator (#182).
const netStatusBadges = (status: HomeNet['status']): ListRowStatus[] =>
  status === 'completed' ? [] : [{
    label: t(`list.value.${status}`),
    tone: NET_STATUS_TONE[status],
  }]

const isLoadingActivity = ref(true)
const isLoadingMoreActivity = ref(false)
const activities = ref<Activity[]>([])
const hasMoreActivity = ref(true)

const resolveBranchLabel = (
  branch?: { name: string; isHeadquarters?: boolean } | null,
  branchCallSign?: { callSign: string } | null,
  callSign?: string | null,
) => {
  if (!branch) return undefined
  const cs = callSign ?? branchCallSign?.callSign
  if (cs) {
    return `${cs} · ${branch.name}`
  }
  return branch.name
}

// Inventory
const authStore = useAuthStore()
const branchStore = useBranchStore()
const showNoOperatorBanner = computed(
  () => authStore.isAuthenticated && !authStore.hasOperator
)
const operatorId = computed(() => authStore.user?.operator?.id ?? null)
const inventoryLink = computed(() => (operatorId.value ? `/operators/${operatorId.value}/inventory` : ''))

const detailEquipmentId = ref<string | null>(null)
const showEquipmentSheet = ref(false)
const openEquipmentDetail = (equipmentId: string) => {
  detailEquipmentId.value = equipmentId
  showEquipmentSheet.value = true
}
const inventoryItems = ref<Array<{ equipmentId: string; imageUrl: string | null; alt: string }>>([])
const myCertificates = ref<OperatorCertificateItem[]>([])
const certificatePreviewDialogCert = ref<OperatorCertificateItem | null>(null)
const { certificatePreviews, loadCertificatePreviews, resetCertificatePreviews, downloadCertificate, downloadingAttendeeId } = useCertificateAssets()

const userBranchIds = computed(() => new Set(branchStore.userBranches.map((membership) => membership.branchId)))
const branchItems = computed<BranchCarouselItem[]>(() =>
  branchStore.userBranches
    .map((membership) => {
      const branch = membership.branch
      if (!branch) return null

      return {
        id: branch.id,
        name: branch.name,
        type: branch.type,
        isHeadquarters: branch.isHeadquarters,
        isActive: branch.isActive,
        callSigns: branch.callSigns ?? [],
      }
    })
    .filter((branch): branch is BranchCarouselItem => !!branch)
)
const visibleBranchItems = computed(() => branchItems.value.slice(0, 2))

const openCertificatePreview = (item: OperatorCertificateItem) => {
  certificatePreviewDialogCert.value = item
}

const closeCertificatePreview = () => {
  certificatePreviewDialogCert.value = null
}

const inventoryFailed = ref(false)
const channelsFailed = ref(false)
const certificatesFailed = ref(false)
const netsFailed = ref(false)

async function fetchInventory() {
  const opId = operatorId.value
  if (!opId) {
    inventoryItems.value = []
    isLoadingInventory.value = false
    return
  }

  isLoadingInventory.value = true
  inventoryFailed.value = false
  try {
    const response = await api.get<{ data: Array<any>; total: number }>(`/equipment/operator/${opId}?pageSize=200`)
    const visible = (response.data ?? []).filter((equipment) => equipment.isVisible !== false)
    const nextItems = visible.map((equipment) => {
      const sorted = [...(equipment.photos ?? [])].sort((a, b) => a.sortOrder - b.sortOrder)
      const firstPhoto = sorted[0]
      const imageUrl = firstPhoto?.filePath ? getUploadedFileUrl(firstPhoto.filePath) : (equipment.category?.photoPath ? getUploadedFileUrl(equipment.category.photoPath) : null)
      return {
        equipmentId: equipment.id,
        imageUrl,
        alt: equipment.label || equipment.category?.name || t('inventory.equipment'),
      }
    })
    inventoryItems.value = nextItems
  } catch (e) {
    console.error('Failed to fetch inventory:', e)
    inventoryFailed.value = true
    inventoryItems.value = []
  } finally {
    isLoadingInventory.value = false
  }
}

// Communication channels
const channels = ref<CommunicationChannel[]>([])
const channelsForMyBranches = computed(() => {
  if (userBranchIds.value.size === 0) return []
  return channels.value.filter((channel) => userBranchIds.value.has(channel.branchId))
})

async function fetchChannels() {
  isLoadingChannels.value = true
  channelsFailed.value = false
  try {
    const response = await api.get<{ data: CommunicationChannel[]; total: number }>(`/communication-channel?pageNumber=1&pageSize=100`)
    channels.value = response.data ?? []
  } catch (e) {
    console.error('Failed to fetch channels:', e)
    channelsFailed.value = true
    channels.value = []
  } finally {
    isLoadingChannels.value = false
  }
}

// Channel details and "how to connect", as on the channels page
const selectedChannel = ref<CommunicationChannel | null>(null)
const showChannelSheet = ref(false)
const showTutorialSheet = ref(false)
const tutorialTitle = ref('')
const tutorialContent = ref('')

function openChannelDetail(channel: CommunicationChannel) {
  selectedChannel.value = channel
  showChannelSheet.value = true
}

function openTutorial(channel: CommunicationChannel) {
  const plain = JSON.parse(JSON.stringify(toRaw(channel))) as Record<string, unknown>
  tutorialContent.value = buildTutorialContent(plain, t).content
  tutorialTitle.value = formatCommunicationChannelLabel({ communicationChannel: channel })
  showTutorialSheet.value = true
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

async function fetchMyCertificates() {
  const opId = operatorId.value
  if (!opId) {
    myCertificates.value = []
    resetCertificatePreviews()
    isLoadingCertificates.value = false
    isCertificateEndpointUnavailable.value = false
    return
  }

  isLoadingCertificates.value = true
  isCertificateEndpointUnavailable.value = false
  certificatesFailed.value = false
  try {
    const items = await api.get<OperatorCertificateItem[]>(`/operator/${opId}/certificates`)
    await loadCertificatePreviews(items ?? [])
    myCertificates.value = (items ?? []).map((item) => ({
      ...item,
      imageUrl: certificatePreviews.value[item.attendeeId]?.imagePath
        ? getUploadedFileUrl(certificatePreviews.value[item.attendeeId]!.imagePath)
        : null,
    }))
  } catch (e) {
    const err = e as ApiError
    if (err.statusCode === 404) {
      isCertificateEndpointUnavailable.value = true
    } else {
      certificatesFailed.value = true
    }
    myCertificates.value = []
    resetCertificatePreviews()
  } finally {
    isLoadingCertificates.value = false
  }
}

const fetchNets = async () => {
  try {
    isLoadingNets.value = true
    netsFailed.value = false
    homeNets.value = await api.get<HomeNet[]>('/dashboard/nets/home?limit=6')
  } catch (e) {
    console.error('Failed to fetch nets:', e)
    netsFailed.value = true
    homeNets.value = []
  } finally {
    isLoadingNets.value = false
  }
}

// Activity
const activityFailed = ref(false)

const fetchActivity = async (append = false) => {
  if (append) isLoadingMoreActivity.value = true
  else {
    isLoadingActivity.value = true
    activityFailed.value = false
  }
  try {
    const offset = append ? activities.value.length : 0
    const data = await api.get<Activity[]>(`/dashboard/activity?limit=${ACTIVITY_PAGE_SIZE}&offset=${offset}`)
    activities.value = append ? [...activities.value, ...data] : data
    hasMoreActivity.value = data.length === ACTIVITY_PAGE_SIZE
  } catch (e) {
    console.error('Failed to fetch activity:', e)
    if (!append) activityFailed.value = true
  } finally {
    isLoadingActivity.value = false
    isLoadingMoreActivity.value = false
  }
}

const loadMoreActivity = () => fetchActivity(true)

onMounted(async () => {
  fetchNets()
  void fetchActivity()
  await branchStore.fetchUserBranches()
  void fetchInventory()
  void fetchChannels()
  void fetchMyCertificates()
})
</script>

<template>
  <AppLayout :title="t('nav.dashboard')">
    <NoOperatorBanner v-if="showNoOperatorBanner" class="mb-4 lg:mb-6" />

    <DashboardActiveDisasters class="mb-4 lg:mb-6" />

    <div class="grid grid-cols-1 lg:grid-cols-4 gap-4 lg:gap-6">
      <div class="lg:col-span-3 min-w-0 space-y-6 lg:space-y-8">
        <DashboardSection :icon="Radio" :title="t('dashboard.nets')" :button-text="t('dashboard.allNets')" to="/nets">
          <ListRowSkeleton v-if="isLoadingNets" :count="3" />
          <EmptyState v-else-if="netsFailed" variant="error" class="rounded-lg border" @retry="fetchNets" />
          <EmptyState v-else-if="homeNets.length === 0" :icon="Radio" class="rounded-lg border"
            :message="t('dashboard.noNets')" />
          <div v-else>
            <ListRow
              v-for="net in homeNets"
              :key="net.id"
              :title="net.name"
              :subtitle="`${format.dateTime(net.startedAt ?? net.scheduledAt)} · ${resolveBranchLabel(net.branch, net.branchCallSign, net.callSign) ?? ''}`"
              :status="netStatusBadges(net.status)"
              :fields="[{ label: t('list.field.attendees'), value: net.attendeeCount, numeric: true }]"
            >
              <template #actions>
                <RowLinkButton :to="`/nets/${net.id}`" :label="t('profile.viewNet')" />
              </template>
            </ListRow>
          </div>
        </DashboardSection>

        <DashboardSection :icon="Building2" :title="t('dashboard.branchesImIn')"
          :button-text="t('dashboard.allBranches')" to="/branches">
          <EmptyState v-if="visibleBranchItems.length === 0" :icon="Building2" class="rounded-lg border"
            :message="t('dashboard.noBranchesYet')" />
          <div v-else>
            <BranchRow v-for="branch in visibleBranchItems" :key="branch.id" v-bind="branch" />
          </div>
        </DashboardSection>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6">
          <DashboardCarousel :icon="Award" :title="t('dashboard.myCertificatesTitle')" :button-text="t('nav.certificates')"
            to="/certificates" :items="myCertificates" :is-loading="isLoadingCertificates" item-key="attendeeId">
            <template #empty>
              <EmptyState v-if="certificatesFailed" compact variant="error" @retry="fetchMyCertificates" />
              <EmptyState v-else :icon="Award"
                :message="isCertificateEndpointUnavailable ? t('dashboard.certificateEndpointUnavailable') : t('certificates.noCertificates')" />
            </template>
            <template #default="{ item }">
              <button type="button" @click="openCertificatePreview(item)"
                class="w-[min(100%,200px)] aspect-square overflow-hidden rounded-lg border bg-muted/20 p-0 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-primary/60">
                <img v-if="item.imageUrl" :src="item.imageUrl" :alt="item.netName" class="size-full object-cover" />
                <div v-else
                  class="size-full flex flex-col items-center justify-center gap-2 text-muted-foreground bg-gradient-to-br from-primary/10 to-primary/5">
                  <Award class="size-8 text-primary/60 shrink-0" aria-hidden="true" />
                  <p class="text-xs px-2 text-center font-semibold">{{ item.netName }}</p>
                </div>
              </button>
            </template>
          </DashboardCarousel>
          <DashboardCarousel :icon="Package" :title="t('dashboard.myInventoryTitle')"
            :button-text="t('inventory.viewInventory')" :to="inventoryLink" :is-loading="isLoadingInventory"
            :items="inventoryItems" item-key="equipmentId">
            <template #empty>
              <EmptyState v-if="inventoryFailed" compact variant="error" @retry="fetchInventory" />
              <EmptyState v-else :icon="Package"
                :message="t('inventory.noEquipmentYet')" />
            </template>
            <template #default="{ item }">
              <button type="button" @click="openEquipmentDetail(item.equipmentId)" :aria-label="item.alt"
                class="w-[min(100%,200px)] aspect-square overflow-hidden rounded-lg border bg-muted/20 p-0 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-primary/60">
                <img v-if="item.imageUrl" :src="item.imageUrl" :alt="item.alt" class="size-full object-cover" />
                <div v-else
                  class="size-full flex flex-col items-center justify-center gap-2 text-muted-foreground bg-muted/30">
                  <span class="text-xs px-2 text-center">{{ item.alt }}</span>
                </div>
              </button>
            </template>
          </DashboardCarousel>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6">
          <DashboardStatsWidget />
          <DashboardCarousel :icon="TowerControl" :title="t('communicationChannels.title')"
            :button-text="t('inventory.viewAll')" to="/communication-channels" :items="channelsForMyBranches"
            :is-loading="isLoadingChannels" item-key="id">
            <template #empty>
              <EmptyState v-if="channelsFailed" compact variant="error" @retry="fetchChannels" />
              <EmptyState v-else :icon="TowerControl"
                :message="t('communicationChannels.noInfrastructure')" />
            </template>
            <template #default="{ item }">
              <div class="w-[min(100%,280px)]">
                <ChannelRow :channel="item" @select="openChannelDetail" @open-tutorial="openTutorial" />
              </div>
            </template>
          </DashboardCarousel>
        </div>

        <Suspense>
          <MapPreviewWidget />
          <template #fallback>
            <Skeleton class="min-h-105 rounded-lg" />
          </template>
        </Suspense>
      </div>

      <aside class="lg:col-span-1 min-w-0 space-y-4 lg:sticky lg:top-16 lg:self-start">
        <div class="hidden lg:block">
          <ProfileCard />
        </div>
        <ActivityFeed
          :activities="activities"
          :is-loading="isLoadingActivity"
          :load-failed="activityFailed"
          @retry="fetchActivity()"
          :has-more="hasMoreActivity"
          :is-loading-more="isLoadingMoreActivity"
          @load-more="loadMoreActivity"
        />
      </aside>
    </div>

    <ChannelDetailSheet
      v-model:open="showChannelSheet"
      :channel="selectedChannel"
      :can-manage="false"
      @open-tutorial="openTutorial"
    />
    <DetailSheet
      v-model:open="showTutorialSheet"
      :title="tutorialTitle"
      :description="t('communicationChannels.tutorialDescription')"
      size="md"
    >
      <div class="tutorial-content text-sm text-foreground wrap-anywhere" v-html="renderMarkdown(tutorialContent)" />
      <template #footer="{ close }">
        <Button variant="outline" @click="close">
          {{ t('common.close') }}
        </Button>
      </template>
    </DetailSheet>
    <EquipmentDetailSheet
      :open="showEquipmentSheet"
      :equipment-id="detailEquipmentId"
      @update:open="showEquipmentSheet = $event"
    />
    <CertificateViewer
      :open="!!certificatePreviewDialogCert"
      :certificate="certificatePreviewDialogCert"
      :preview="certificatePreviewDialogCert ? certificatePreviews[certificatePreviewDialogCert.attendeeId] ?? null : null"
      :is-downloading="downloadingAttendeeId === certificatePreviewDialogCert?.attendeeId"
      @update:open="(open) => !open && closeCertificatePreview()"
      @download="certificatePreviewDialogCert && downloadCertificate(certificatePreviewDialogCert, { successMessage: t('certificates.downloadSuccess') })"
    />
  </AppLayout>
</template>
