<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useFormat } from '@/composables'
import { toast } from 'vue-sonner'
import { Archive, CalendarPlus, Pencil, RotateCcw, Send, Siren, Users } from 'lucide-vue-next'
import AppLayout from '@/components/layout/AppLayout.vue'
import AddInformationSheet from '@/components/disasters/AddInformationSheet.vue'
import CreateObservationSheet from '@/components/disasters/CreateObservationSheet.vue'
import DisasterObservationsMap from '@/components/disasters/DisasterObservationsMap.vue'
import ObservationFilterBar from '@/components/disasters/ObservationFilterBar.vue'
import EditDisasterSheet from '@/components/disasters/EditDisasterSheet.vue'
import ManageMembersSheet from '@/components/disasters/ManageMembersSheet.vue'
import PublishingSheet from '@/components/disasters/PublishingSheet.vue'
import ObservationTypeButtons from '@/components/disasters/ObservationTypeButtons.vue'
import {
  ActionMenu,
  AlertBanner,
  ConfirmDialog,
  EmptyState,
  ObservationCard,
  StatusBadge,
  type ActionMenuItem,
} from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuthStore } from '@/stores/auth'
import { translateError } from '@/i18n'
import { api, loadFailureState, type ApiError, type LoadState } from '@/lib/api'
import { ROOT_OBSERVATION_TYPES } from '@/lib/observation-hierarchy'
import type {
  Disaster,
  DisasterMembership,
  Observation,
  ObservationFeedbackType,
  ObservationFilters,
  ObservationStatus,
  ObservationType,
  RankedObservation,
} from '@/types/disaster'

const { t, locale } = useI18n()
const { dateTime } = useFormat()
const route = useRoute()
const authStore = useAuthStore()

const disasterId = computed(() => route.params.id as string)

const disaster = ref<Disaster | null>(null)
const loadState = ref<LoadState>('loading')
const isDisasterAdmin = ref(false)
const members = ref<DisasterMembership[]>([])
const allObservations = ref<RankedObservation[]>([])
const isLoadingObservations = ref(false)
const observationsFailed = ref(false)
const userFeedbackMap = ref<Record<string, ObservationFeedbackType | null>>({})

const showEditSheet = ref(false)
const showCreateObservationSheet = ref(false)
const createObservationType = ref<ObservationType | undefined>(undefined)
const createObservationLat = ref<number | undefined>(undefined)
const createObservationLng = ref<number | undefined>(undefined)
const showAddInformationSheet = ref(false)
const showManageMembersSheet = ref(false)
const showPublishingSheet = ref(false)
const addInformationParent = ref<Observation | null>(null)
const addInformationType = ref<ObservationType | undefined>(undefined)
const highlightedObservationId = ref<string | null>(null)

const showArchiveDialog = ref(false)
const showReactivateDialog = ref(false)
const isArchiving = ref(false)

const isArchived = computed(() => !!disaster.value?.archivedAt)
const readOnly = computed(() => isArchived.value)

const headerActions = computed<ActionMenuItem[]>(() => {
  if (!isDisasterAdmin.value) return []
  const actions: ActionMenuItem[] = []
  if (!isArchived.value) {
    actions.push({ key: 'edit', label: t('disaster.edit'), icon: Pencil, onSelect: () => (showEditSheet.value = true) })
    actions.push({ key: 'archive', label: t('disaster.archive'), icon: Archive, onSelect: () => (showArchiveDialog.value = true) })
  } else {
    actions.push({ key: 'reactivate', label: t('disaster.reactivate'), icon: RotateCcw, onSelect: () => (showReactivateDialog.value = true) })
  }
  actions.push({ key: 'members', label: t('disaster.manageMembers'), icon: Users, onSelect: () => (showManageMembersSheet.value = true) })
  actions.push({ key: 'publishing', label: t('publishing.disaster.title'), icon: Send, onSelect: () => (showPublishingSheet.value = true) })
  return actions
})

const rootObservations = computed(() =>
  allObservations.value.filter(o => !o.parentObservationId),
)

const childrenByParentId = computed(() => {
  const map = new Map<string, RankedObservation[]>()
  for (const obs of allObservations.value) {
    if (!obs.parentObservationId) continue
    const list = map.get(obs.parentObservationId) ?? []
    list.push(obs)
    map.set(obs.parentObservationId, list)
  }
  return map
})

const filters = ref<ObservationFilters>({
  severity: 'all',
  confidence: 'all',
  openState: 'open',
  resourceKind: 'all',
  province: 'all',
  district: 'all',
})

function uniqueSortedLocations(values: Array<string | null>): string[] {
  const present = values.filter((v): v is string => !!v)
  return [...new Set(present)].sort((a, b) => a.localeCompare(b, locale.value))
}

const provinceOptions = computed(() =>
  uniqueSortedLocations(allObservations.value.map(o => o.province)),
)

const districtOptions = computed(() =>
  uniqueSortedLocations(
    allObservations.value
      .filter(o => filters.value.province === 'all' || o.province === filters.value.province)
      .map(o => o.district),
  ),
)

function matchesFilters(root: RankedObservation): boolean {
  const f = filters.value
  if (f.severity !== 'all' && root.severity !== f.severity) return false
  if (f.confidence !== 'all' && root.confidenceLabel !== f.confidence) return false
  if (f.openState === 'open' && root.groupStatus !== 'OPEN') return false
  // REFUTED counts as closed.
  if (f.openState === 'closed' && root.groupStatus === 'OPEN') return false
  if (f.resourceKind !== 'all') {
    const children = childrenByParentId.value.get(root.id) ?? []
    const hasKind = children.some(
      c => c.type === 'RESOURCE_NEED' && c.resourceKind === f.resourceKind,
    )
    if (!hasKind) return false
  }
  if (f.province !== 'all' && root.province !== f.province) return false
  if (f.district !== 'all' && root.district !== f.district) return false
  return true
}

const GROUP_STATUS_ORDER: Record<ObservationStatus, number> = {
  OPEN: 0,
  CLOSED: 1,
  REFUTED: 2,
}

// One filtered list feeds both the map and the cards. Open groups come first.
const filteredRootObservations = computed(() =>
  rootObservations.value
    .filter(matchesFilters)
    .sort(
      (a, b) =>
        GROUP_STATUS_ORDER[a.groupStatus ?? 'CLOSED'] -
        GROUP_STATUS_ORDER[b.groupStatus ?? 'CLOSED'],
    ),
)

async function fetchDisaster() {
  loadState.value = 'loading'
  try {
    disaster.value = await api.get<Disaster>(`/disaster/${disasterId.value}`)
    loadState.value = 'ready'
  } catch (e) {
    disaster.value = null
    loadState.value = loadFailureState(e)
  }
}

async function fetchAdminStatus() {
  if (authStore.isSuperAdmin) {
    isDisasterAdmin.value = true
    await fetchMembers()
    return
  }
  try {
    members.value = await api.get<DisasterMembership[]>(`/disaster/${disasterId.value}/members`)
    isDisasterAdmin.value = true
  } catch (e) {
    const error = e as ApiError
    if (error.statusCode === 403) {
      isDisasterAdmin.value = false
      members.value = []
    }
  }
}

async function fetchMembers() {
  try {
    members.value = await api.get<DisasterMembership[]>(`/disaster/${disasterId.value}/members`)
  } catch {
    members.value = []
  }
}

async function fetchObservations() {
  isLoadingObservations.value = true
  observationsFailed.value = false
  try {
    allObservations.value = await api.get<RankedObservation[]>(
      `/disaster/${disasterId.value}/observations?rootOnly=false`,
    )
  } catch {
    allObservations.value = []
    observationsFailed.value = true
  } finally {
    isLoadingObservations.value = false
  }
}

async function handleFeedback(observationId: string, type: ObservationFeedbackType) {
  const current = userFeedbackMap.value[observationId]
  try {
    if (current === type) {
      await api.delete(`/observation/${observationId}/feedback`)
      userFeedbackMap.value = { ...userFeedbackMap.value, [observationId]: null }
      toast.success(t('disaster.feedbackRemoved'))
    } else {
      await api.post(`/observation/${observationId}/feedback`, { type })
      userFeedbackMap.value = { ...userFeedbackMap.value, [observationId]: type }
      toast.success(t('disaster.feedbackSuccess'))
    }
    await fetchObservations()
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
  }
}

function openAddInformation(observation: Observation, type?: ObservationType) {
  addInformationParent.value = observation
  addInformationType.value = type
  showAddInformationSheet.value = true
}

function openCreateObservation(obsType: ObservationType) {
  createObservationType.value = obsType
  createObservationLat.value = undefined
  createObservationLng.value = undefined
  showCreateObservationSheet.value = true
}

function handleCreateAt(payload: { lat: number; lng: number; type: ObservationType }) {
  createObservationType.value = payload.type
  createObservationLat.value = payload.lat
  createObservationLng.value = payload.lng
  showCreateObservationSheet.value = true
}

function handleMapSelect(id: string) {
  highlightedObservationId.value = id
  nextTick(() => {
    document.getElementById(`observation-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  })
}

function handleShowOnMap(id: string) {
  highlightedObservationId.value = id
  nextTick(() => {
    document.getElementById('disaster-map-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}

async function confirmArchive() {
  if (!disaster.value) return
  isArchiving.value = true
  try {
    disaster.value = await api.post<Disaster>(`/disaster/${disaster.value.id}/archive`)
    toast.success(t('disaster.archiveSuccess'))
    showArchiveDialog.value = false
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
  } finally {
    isArchiving.value = false
  }
}

async function confirmReactivate() {
  if (!disaster.value) return
  isArchiving.value = true
  try {
    disaster.value = await api.post<Disaster>(`/disaster/${disaster.value.id}/reactivate`)
    toast.success(t('disaster.reactivateSuccess'))
    showReactivateDialog.value = false
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
  } finally {
    isArchiving.value = false
  }
}

function handleDisasterUpdated(updated: Disaster) {
  disaster.value = updated
}

function handleObservationCreated() {
  fetchObservations()
}

function handleAddInformationFromCreate(observation: Observation) {
  openAddInformation(observation)
}

function loadAll() {
  fetchDisaster()
  fetchAdminStatus()
  fetchObservations()
}

watch(disasterId, loadAll)

onMounted(loadAll)
</script>

<template>
  <AppLayout
    :title="disaster?.name ?? t('nav.disasters')"
    :breadcrumb-label="disaster?.name"
  >
    <template #actions>
      <ActionMenu v-if="disaster && isDisasterAdmin" :actions="headerActions" :visible="2" />
    </template>

    <div v-if="loadState === 'loading'" class="space-y-4">
      <Skeleton class="h-8 w-64" />
      <Skeleton class="h-24 w-full" />
    </div>

    <EmptyState v-else-if="loadState === 'notFound'" :message="t('error.notFound')">
      <template #action>
        <Button as-child variant="outline" size="sm">
          <RouterLink to="/disasters">{{ t('common.backToList') }}</RouterLink>
        </Button>
      </template>
    </EmptyState>

    <EmptyState v-else-if="loadState === 'error' || !disaster" variant="error" @retry="loadAll" />

    <div v-else class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div class="flex flex-wrap items-center gap-2 min-w-0">
          <Siren class="size-5 text-muted-foreground shrink-0" aria-hidden="true" />
          <span class="text-sm font-medium">
            {{ t(`disaster.disasterType.${disaster.type}`) }}
          </span>
          <StatusBadge v-if="isArchived" size="sm">{{ t('disaster.archived') }}</StatusBadge>
        </div>

        <p class="text-xs text-muted-foreground inline-flex items-center gap-1 shrink-0" :title="t('disaster.createdAt')">
          <CalendarPlus class="size-3.5 shrink-0" aria-hidden="true" />
          {{ dateTime(disaster.createdAt) }}
        </p>
      </div>

      <AlertBanner v-if="isArchived" tone="warning" role="note" :message="t('disaster.archivedReadOnly')" />

      <div v-if="disaster.metadata" class="space-y-2">
        <p class="text-sm font-medium text-muted-foreground">{{ t('disaster.metadata') }}</p>
        <dl class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div v-if="disaster.metadata.magnitude != null">
            <dt class="text-xs text-muted-foreground">{{ t('disaster.magnitude') }}</dt>
            <dd class="font-medium">{{ Number(disaster.metadata.magnitude).toFixed(1) }}</dd>
          </div>
          <div v-if="disaster.metadata.epicenter">
            <dt class="text-xs text-muted-foreground">{{ t('disaster.epicenter') }}</dt>
            <dd class="font-medium">{{ disaster.metadata.epicenter }}</dd>
          </div>
          <div v-if="disaster.metadata.affectedCities?.length" class="sm:col-span-2">
            <dt class="text-xs text-muted-foreground">{{ t('disaster.affectedCities') }}</dt>
            <dd class="font-medium">{{ disaster.metadata.affectedCities.join(', ') }}</dd>
          </div>
        </dl>
      </div>

      <Separator class="my-6" />

      <ObservationTypeButtons
        v-if="!readOnly"
        :types="ROOT_OBSERVATION_TYPES"
        variant="card"
        class="mb-4"
        @select="openCreateObservation"
      />

      <ObservationFilterBar
        v-if="rootObservations.length > 0"
        v-model="filters"
        :provinces="provinceOptions"
        :districts="districtOptions"
      />

      <section id="disaster-map-heading" :aria-label="t('disaster.mapTitle')" class="scroll-mt-4">
        <DisasterObservationsMap
          :observations="filteredRootObservations"
          :highlighted-id="highlightedObservationId"
          :allow-create="!readOnly"
          @select="handleMapSelect"
          @create-at="handleCreateAt"
        />
      </section>

      <Separator class="my-8" />

      <section :aria-label="t('disaster.observations')">
        <div v-if="isLoadingObservations" class="space-y-3">
          <Skeleton v-for="i in 3" :key="i" class="h-32 w-full" />
        </div>

        <EmptyState v-else-if="observationsFailed" variant="error" @retry="fetchObservations" />

        <EmptyState v-else-if="rootObservations.length === 0" :message="t('disaster.observationsEmpty')" />

        <EmptyState
          v-else-if="filteredRootObservations.length === 0"
          :message="t('disaster.filters.noResults')"
        />

        <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <ObservationCard
            v-for="obs in filteredRootObservations"
            :key="obs.id"
            :observation="obs"
            :children="childrenByParentId.get(obs.id) ?? []"
            :read-only="readOnly"
            :user-feedback-map="userFeedbackMap"
            :highlighted="highlightedObservationId === obs.id"
            :current-user-id="authStore.user?.id"
            @support="(id) => handleFeedback(id, 'SUPPORT')"
            @contradict="(id) => handleFeedback(id, 'CONTRADICT')"
            @add-information="(type) => openAddInformation(obs, type)"
            @show-on-map="handleShowOnMap(obs.id)"
          />
        </div>
      </section>

    </div>

    <EditDisasterSheet
      v-model:open="showEditSheet"
      :disaster="disaster"
      @updated="handleDisasterUpdated"
    />

    <CreateObservationSheet
      v-model:open="showCreateObservationSheet"
      :disaster-id="disasterId"
      :initial-type="createObservationType"
      :initial-lat="createObservationLat"
      :initial-lng="createObservationLng"
      @created="handleObservationCreated"
      @add-information="handleAddInformationFromCreate"
      @feedback-support="handleObservationCreated"
    />

    <AddInformationSheet
      v-model:open="showAddInformationSheet"
      :disaster-id="disasterId"
      :parent-observation="addInformationParent"
      :children="addInformationParent ? (childrenByParentId.get(addInformationParent.id) ?? []) : []"
      :initial-type="addInformationType"
      @created="handleObservationCreated"
    />

    <ManageMembersSheet
      v-model:open="showManageMembersSheet"
      :disaster-id="disasterId"
      :members="members"
      @updated="fetchMembers"
    />

    <PublishingSheet v-model:open="showPublishingSheet" :disaster-id="disasterId" :archived="isArchived" />

    <ConfirmDialog
      v-model:open="showArchiveDialog"
      :title="t('disaster.archive')"
      :description="t('disaster.archiveConfirm')"
      :confirm-label="t('disaster.archive')"
      destructive
      :loading="isArchiving"
      @confirm="confirmArchive"
    />

    <ConfirmDialog
      v-model:open="showReactivateDialog"
      :title="t('disaster.reactivate')"
      :description="t('disaster.reactivateConfirm')"
      :confirm-label="t('disaster.reactivate')"
      :loading="isArchiving"
      @confirm="confirmReactivate"
    />
  </AppLayout>
</template>
