<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useFormat, useListQuery } from '@/composables'
import { toast } from 'vue-sonner'
import { Archive, CalendarPlus, Pencil, RotateCcw, Send, Siren, Users } from 'lucide-vue-next'
import AppLayout from '@/components/layout/AppLayout.vue'
import AddInformationSheet from '@/components/disasters/AddInformationSheet.vue'
import CreateObservationSheet from '@/components/disasters/CreateObservationSheet.vue'
import DisasterObservationsMap from '@/components/disasters/DisasterObservationsMap.vue'
import ObservationFilterBar from '@/components/disasters/ObservationFilterBar.vue'
import ObservationRow from '@/components/disasters/ObservationRow.vue'
import ObservationSheet from '@/components/disasters/ObservationSheet.vue'
import EditDisasterSheet from '@/components/disasters/EditDisasterSheet.vue'
import ManageMembersSheet from '@/components/disasters/ManageMembersSheet.vue'
import PublishingSheet from '@/components/disasters/PublishingSheet.vue'
import ObservationTypeButtons from '@/components/disasters/ObservationTypeButtons.vue'
import {
  ListCountLine,
  ListRowSkeleton,
  ActionMenu,
  AlertBanner,
  ConfirmDialog,
  EmptyState,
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
  ObservationType,
  RankedObservation,
  ObservationSeverity,
} from '@/types/disaster'
import type { Facets } from '@/types/facets'
import { facetCount } from '@/lib/filters'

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
const selectedObservationId = ref<string | null>(null)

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
const selectedObservation = computed(() => rootObservations.value.find(o => o.id === selectedObservationId.value) ?? null)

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

const observationQuery = useListQuery({ severity: '', confidence: '', openState: 'open', resourceKind: '', province: '', sort: 'newest' }, {
  allowed: {
    severity: ['', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
    confidence: ['', 'LIKELY_TRUE', 'NEEDS_CONFIRMATION', 'CONFLICTING', 'MISLEADING'],
    openState: ['open', 'closed', 'all'],
    resourceKind: ['', 'WATER', 'FOOD', 'SHELTER', 'MEDICAL_SUPPLIES', 'ENERGY', 'PERSONNEL', 'OTHER'],
    sort: ['newest', 'severity', 'support'],
  },
})
const filters = computed(() => observationQuery.state as ObservationFilters)

function uniqueSortedLocations(values: Array<string | null>): string[] {
  const present = values.filter((v): v is string => !!v)
  return [...new Set(present)].sort((a, b) => a.localeCompare(b, locale.value))
}

const provinceOptions = computed(() =>
  uniqueSortedLocations(allObservations.value.map(o => o.province)),
)

/** The values of one filter that a root observation falls under. */
const FILTER_VALUES: Record<keyof ObservationFilters, (root: RankedObservation) => string[]> = {
  severity: root => (root.severity ? [root.severity] : []),
  confidence: root => [root.confidenceLabel],
  // REFUTED counts as closed.
  openState: root => [root.groupStatus === 'OPEN' ? 'open' : 'closed', 'all'],
  resourceKind: root => (childrenByParentId.value.get(root.id) ?? [])
    .flatMap(c => (c.type === 'RESOURCE_NEED' && c.resourceKind ? [c.resourceKind] : [])),
  province: root => (root.province ? [root.province] : []),
}
const FILTER_KEYS = Object.keys(FILTER_VALUES) as (keyof ObservationFilters)[]

function matchesFilters(root: RankedObservation, except?: keyof ObservationFilters): boolean {
  return FILTER_KEYS.every((key) => {
    const value = filters.value[key]
    return key === except || value === '' || value === 'all' || FILTER_VALUES[key](root).includes(value)
  })
}

// Counted here, not by the API (D63): each filter's counts apply all the other filters.
const facets = computed<Facets>(() => Object.fromEntries(FILTER_KEYS.map((key) => {
  const counts = new Map<string, number>()
  for (const root of rootObservations.value) {
    if (!matchesFilters(root, key)) continue
    for (const value of new Set(FILTER_VALUES[key](root))) counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return [key, [...counts].map(([value, count]) => ({ value, count }))]
})))

const SEVERITY_RANK: Record<ObservationSeverity, number> = { LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 4 }

const byNewest = (a: RankedObservation, b: RankedObservation) =>
  new Date(b.eventTime).getTime() - new Date(a.eventTime).getTime()

const SORTERS: Record<string, (a: RankedObservation, b: RankedObservation) => number> = {
  newest: byNewest,
  severity: (a, b) => (b.severity ? SEVERITY_RANK[b.severity] : 0) - (a.severity ? SEVERITY_RANK[a.severity] : 0) || byNewest(a, b),
  support: (a, b) => b.supportCount - a.supportCount || byNewest(a, b),
}

const sortOptions = computed(() => [
  { value: 'newest', label: t('list.p8.sortNewest') },
  { value: 'severity', label: t('disaster.severity') },
  { value: 'support', label: t('list.p8.sortSupport') },
])

const criticalShortcut = computed(() => {
  const count = facetCount(facets.value, 'severity', 'CRITICAL')
  return { key: 'severity', value: 'CRITICAL', current: filters.value.severity, count, label: t('list.p8.criticalShortcut', { count }), tone: 'danger' as const }
})

// One filtered list feeds both the map and the rows.
const filteredRootObservations = computed(() =>
  rootObservations.value
    .filter(o => matchesFilters(o))
    .sort(SORTERS[observationQuery.state.sort] ?? byNewest),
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

// Seeds the viewer's own votes from the server. Observations without the field (older API) keep the local value.
function syncUserFeedback(observations: RankedObservation[]) {
  const next = { ...userFeedbackMap.value }
  for (const o of observations) {
    if (o.myFeedback !== undefined) next[o.id] = o.myFeedback
  }
  userFeedbackMap.value = next
}

async function fetchObservations() {
  isLoadingObservations.value = true
  observationsFailed.value = false
  try {
    allObservations.value = await api.get<RankedObservation[]>(
      `/disaster/${disasterId.value}/observations?rootOnly=false`,
    )
    syncUserFeedback(allObservations.value)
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
  selectedObservationId.value = id
}

function handleShowOnMap(id: string) {
  highlightedObservationId.value = id
  nextTick(() => {
    document.getElementById('disaster-map-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}

function showSelectedOnMap() {
  const id = selectedObservationId.value
  if (!id) return
  selectedObservationId.value = null
  handleShowOnMap(id)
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
      <ActionMenu v-if="disaster && isDisasterAdmin" :actions="headerActions" :visible="2" size="default" />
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
        :values="filters"
        :provinces="provinceOptions"
        :facets="facets"
        @change="observationQuery.set"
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
        <template v-if="rootObservations.length > 0">
          <ListCountLine
            :shown="filteredRootObservations.length"
            :total="rootObservations.length"
            :entity="t('list.p8.observationEntity')"
            :loading="isLoadingObservations"
            :shortcut="criticalShortcut"
            :sort="observationQuery.state.sort"
            :sort-options="sortOptions"
            @change="observationQuery.set"
          />
          <Separator />
        </template>

        <div v-if="isLoadingObservations && rootObservations.length === 0" class="@container">
          <ListRowSkeleton :count="3" />
        </div>

        <EmptyState v-else-if="observationsFailed" variant="error" @retry="fetchObservations" />

        <EmptyState v-else-if="rootObservations.length === 0" :message="t('disaster.observationsEmpty')" />

        <EmptyState
          v-else-if="filteredRootObservations.length === 0"
          :message="t('disaster.filters.noResults')"
        />

        <div v-else class="@container">
          <ObservationRow
            v-for="obs in filteredRootObservations"
            :key="obs.id"
            :observation="obs"
            @select="selectedObservationId = obs.id"
          />
        </div>
      </section>

    </div>

    <ObservationSheet
      :open="selectedObservationId !== null"
      :observation="selectedObservation"
      :children="selectedObservation ? (childrenByParentId.get(selectedObservation.id) ?? []) : []"
      :read-only="readOnly"
      :user-feedback-map="userFeedbackMap"
      :current-user-id="authStore.user?.id"
      @update:open="(open) => !open && (selectedObservationId = null)"
      @support="(id) => handleFeedback(id, 'SUPPORT')"
      @contradict="(id) => handleFeedback(id, 'CONTRADICT')"
      @add-information="selectedObservation && openAddInformation(selectedObservation)"
      @show-on-map="showSelectedOnMap"
    />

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
