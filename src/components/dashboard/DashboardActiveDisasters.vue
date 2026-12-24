<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import { Siren, ThumbsDown, ThumbsUp } from 'lucide-vue-next'
import DashboardWidget from '@/components/dashboard/widgets/DashboardWidget.vue'
import CreateObservationSheet from '@/components/disasters/CreateObservationSheet.vue'
import DashboardDisasterCard from '@/components/disasters/DashboardDisasterCard.vue'
import DisasterObservationsMap from '@/components/disasters/DisasterObservationsMap.vue'
import { EmptyState, ListGroupHeader, StatusDot } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { useFormat } from '@/composables'
import { useVisiblePolling } from '@/composables/useVisiblePolling'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { ownPointOf } from '@/lib/own-point'
import { OBSERVATION_SEVERITY_TONE } from '@/lib/status-tones'
import { useAuthStore } from '@/stores/auth'
import type { DashboardConfirmation } from '@/types/dashboard'
import type { DisasterListResponse, DisasterWithStats, ObservationType, RankedObservation } from '@/types/disaster'

const emit = defineEmits<{
  /** Whether the block is shown with at least one active disaster */
  active: [value: boolean]
}>()

const { t } = useI18n()
const router = useRouter()
const { relative } = useFormat()
const authStore = useAuthStore()

const disasters = shallowRef<DisasterWithStats[]>([])
const confirmations = shallowRef<DashboardConfirmation[]>([])
const observations = shallowRef<RankedObservation[]>([])
const loadFailed = ref(false)

const showCreateSheet = ref(false)
const selectedDisasterId = ref<string | null>(null)
const createObservationType = ref<ObservationType | undefined>(undefined)

const ownPoint = computed(() => ownPointOf(authStore.user?.operator))
const plotted = computed(() => observations.value.filter((o) => o.lat != null && o.lng != null))
const hasCritical = computed(() => plotted.value.some((o) => o.severity === 'CRITICAL'))
const caption = computed(() =>
  [
    hasCritical.value ? t('home.disaster.legendCritical') : null,
    ownPoint.value ? t('home.disaster.legendYou') : null,
  ].filter(Boolean).join(' · '),
)

async function fetchConfirmations() {
  try {
    confirmations.value = await api.get<DashboardConfirmation[]>('/dashboard/confirmations')
  } catch (error) {
    console.error('Failed to fetch confirmations:', error)
  }
}

async function fetchObservations(ids: string[]) {
  try {
    const lists = await Promise.all(
      ids.map((id) => api.get<RankedObservation[]>(`/disaster/${id}/observations?rootOnly=true`)),
    )
    const next = lists.flat()
    // An unchanged list keeps the map view across refreshes.
    if (JSON.stringify(next) !== JSON.stringify(observations.value)) observations.value = next
  } catch (error) {
    console.error('Failed to fetch observations:', error)
  }
}

/** Silent: a failed refresh keeps the last data. */
async function refresh() {
  loadFailed.value = false
  try {
    const response = await api.get<DisasterListResponse>('/disaster?status=active&limit=6')
    disasters.value = (response.data ?? []) as DisasterWithStats[]
  } catch (error) {
    console.error('Failed to fetch active disasters:', error)
    loadFailed.value = disasters.value.length === 0
    return
  }
  if (disasters.value.length === 0) {
    confirmations.value = []
    observations.value = []
    return
  }
  await Promise.all([fetchConfirmations(), fetchObservations(disasters.value.slice(0, 3).map((d) => d.id))])
}

watch(() => disasters.value.length > 0, (value) => emit('active', value))
useVisiblePolling(refresh, () => (disasters.value.length > 0 ? 60_000 : null))
void refresh()

const sendingId = ref<string | null>(null)

async function sendFeedback(observationId: string, type: 'SUPPORT' | 'CONTRADICT') {
  sendingId.value = observationId
  try {
    await api.post(`/observation/${observationId}/feedback`, { type })
    await refresh()
  } catch (error) {
    toast.error(translateError((error as ApiError).message || 'error.serverError'))
  } finally {
    sendingId.value = null
  }
}

function confirmationTitle(item: DashboardConfirmation): string {
  return [t(`disaster.observationType.${item.type}`), item.locationLabel].filter(Boolean).join(' · ')
}

function openDisaster(observationId: string) {
  const disasterId = observations.value.find((o) => o.id === observationId)?.disasterId
  if (disasterId) void router.push(`/disasters/${disasterId}`)
}

function openCreateObservation(disasterId: string, type: ObservationType) {
  selectedDisasterId.value = disasterId
  createObservationType.value = type
  showCreateSheet.value = true
}
</script>

<template>
  <DashboardWidget
    v-if="loadFailed || disasters.length > 0"
    :icon="Siren"
    :title="t('disaster.activeDisastersTitle')"
    :action="{ to: '/disasters', text: t('inventory.viewAll') }"
  >
    <EmptyState v-if="loadFailed" compact variant="error" @retry="refresh" />

    <div v-else class="grid gap-3 p-3" :class="plotted.length > 0 ? 'lg:grid-cols-2' : ''">
      <div class="flex min-w-0 flex-col gap-3">
        <DashboardDisasterCard
          v-for="disaster in disasters"
          :key="disaster.id"
          :disaster="disaster"
          @add-observation="openCreateObservation"
        />

        <div v-if="confirmations.length > 0">
          <ListGroupHeader :label="t('home.disaster.confirmTitle')" />
          <ul class="divide-y">
            <li v-for="item in confirmations" :key="item.observationId" class="space-y-2 px-1.5 py-2.5">
              <div>
                <p class="text-sm font-medium wrap-anywhere">{{ confirmationTitle(item) }}</p>
                <p class="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  <StatusDot v-if="item.severity" :tone="OBSERVATION_SEVERITY_TONE[item.severity]">
                    {{ t(`disaster.severityLevel.${item.severity}`) }}
                  </StatusDot>
                  <span>{{ relative(item.eventTime) }} · {{ item.distanceKm }} km</span>
                </p>
              </div>
              <div class="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  :disabled="sendingId === item.observationId"
                  @click="sendFeedback(item.observationId, 'SUPPORT')"
                >
                  <ThumbsUp class="size-4" aria-hidden="true" />
                  {{ t('home.disaster.support', { n: item.supportCount }) }}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  :disabled="sendingId === item.observationId"
                  @click="sendFeedback(item.observationId, 'CONTRADICT')"
                >
                  <ThumbsDown class="size-4" aria-hidden="true" />
                  {{ t('home.disaster.contradict', { n: item.contradictCount }) }}
                </Button>
              </div>
            </li>
          </ul>
        </div>
      </div>

      <div v-if="plotted.length > 0" class="flex min-w-0 flex-col gap-1.5">
        <div class="relative h-56 lg:h-auto lg:min-h-80 lg:flex-1 [&>div]:absolute [&>div]:inset-0 [&>div]:h-auto">
          <DisasterObservationsMap
            :observations="observations"
            :own-point="ownPoint"
            select-on-click
            @select="openDisaster"
          />
        </div>
        <p v-if="caption" class="text-xs text-muted-foreground">{{ caption }}</p>
      </div>
    </div>
  </DashboardWidget>

  <CreateObservationSheet
    v-if="selectedDisasterId"
    v-model:open="showCreateSheet"
    :disaster-id="selectedDisasterId"
    :initial-type="createObservationType"
    @created="refresh"
  />
</template>
