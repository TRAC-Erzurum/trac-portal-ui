<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useIntervalFn } from '@vueuse/core'
import { toast } from 'vue-sonner'
import { ChevronRight, Play, Plus, Radio, Settings, Square, UserPlus } from 'lucide-vue-next'
import DashboardMap, { type DashboardMapMarker } from '@/components/dashboard/DashboardMap.vue'
import DashboardWidget from '@/components/dashboard/widgets/DashboardWidget.vue'
import EditNetSheet from '@/components/nets/EditNetSheet.vue'
import { EmptyState, ListGroupHeader, ListRow, RowLinkButton, StatusDot } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { useConfirm, useFormat } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { formatFrequency } from '@/lib/formatters'
import { distanceKm } from '@/lib/maidenhead'
import { ownPointOf } from '@/lib/own-point'
import { NET_STATUS_TONE } from '@/lib/status-tones'
import { useAuthStore } from '@/stores/auth'
import type { DashboardOperations, DashboardPlace, NetState, UpcomingNet } from '@/types/dashboard'

const props = defineProps<{
  data: DashboardOperations | null
  isLoading: boolean
  loadFailed: boolean
  clockOffset: number
  /** While the disaster block is shown, this block has no map and is one column. */
  hideMap: boolean
  /** The viewer's APRS devices, added to the map when there is one */
  deviceMarkers: DashboardMapMarker[]
}>()

const emit = defineEmits<{
  /** Refetch `GET /dashboard/operations` */
  refresh: []
  'create-net': [mode: 'today' | 'scheduled']
  /** Whether the block shows its map */
  map: [shown: boolean]
}>()

const { t } = useI18n()
const format = useFormat()
const confirm = useConfirm()
const authStore = useAuthStore()

const featured = computed(() => props.data?.featured ?? null)
const upcoming = computed(() => props.data?.upcoming ?? [])
const lastCompleted = computed(() => props.data?.lastCompleted ?? null)
const isMember = computed(() => authStore.hasRole('member'))
const ownPoint = computed(() => ownPointOf(authStore.user?.operator))

const title = computed(() => {
  switch (featured.value?.state) {
    case 'live': return t('home.net.titleLive')
    case 'today': return t('home.net.titleToday')
    case 'upcoming': return t('home.net.titleUpcoming')
    default: return t('home.net.title')
  }
})

// Elapsed and remaining minutes
const clientNow = ref(Date.now())
useIntervalFn(() => (clientNow.value = Date.now()), 10_000)
const now = computed(() => clientNow.value + props.clockOffset)

const stateText = computed(() => {
  const net = featured.value
  if (!net) return ''
  if (net.state === 'live') {
    const parts: string[] = []
    if (net.startedAt) {
      const n = Math.max(0, Math.floor((now.value - Date.parse(net.startedAt)) / 60_000)) + 1
      parts.push(t('home.net.minute', { n }))
    }
    if (net.estimatedDurationMinutes) parts.push(t('home.net.approx', { m: net.estimatedDurationMinutes }))
    return parts.join(' · ')
  }
  if (!net.scheduledAt) return ''
  if (net.state === 'upcoming') return format.dateTime(net.scheduledAt)
  const parts = [format.time(net.scheduledAt)]
  const left = Math.ceil((Date.parse(net.scheduledAt) - now.value) / 60_000)
  if (left > 0) {
    parts.push(left >= 60
      ? t('home.net.leftHours', { h: Math.floor(left / 60), m: left % 60 })
      : t('home.net.leftMinutes', { m: left }))
  }
  return parts.join(' · ')
})

const byline = computed(() => {
  const net = featured.value
  if (!net) return ''
  const live = net.state === 'live'
  const parts: string[] = []
  if (net.manager) {
    const key = live
      ? net.isManager ? 'home.net.managerYou' : 'home.net.manager'
      : net.isManager ? 'home.net.willManageYou' : 'home.net.willManage'
    parts.push(t(key, { callSign: net.manager.callSign }))
  }
  if (!live) parts.push(net.branchName)
  else if (net.attendeeCount != null) parts.push(t('home.net.attendees', { n: net.attendeeCount }))
  return parts.join(' · ')
})

const channel = computed(() => featured.value?.channels.find((c) => c.frequency || c.echolinkNode) ?? null)
const frequencyLabel = computed(() => {
  const c = channel.value
  if (c?.kind === 'repeater' && c.location) return t('home.net.freqRepeater', { name: c.location })
  if (c?.kind === 'simplex') return t('home.net.freqSimplex')
  return t('home.net.freq')
})
const channelFields = computed(() => {
  const c = channel.value
  return [
    { label: t('home.net.offset'), value: c?.offset },
    { label: t('home.net.tone'), value: c?.tone },
    { label: t('home.net.mode'), value: c?.mode },
    { label: t('home.net.station'), value: featured.value?.stationCallSign },
  ].filter((field): field is { label: string; value: string } => !!field.value)
})

const attendance = computed(() => {
  const net = featured.value
  if (!net || net.state !== 'live' || net.canManage) return ''
  if (!net.me) return t('home.net.notListed')
  const parts = [t('home.net.listed', { position: net.me.position })]
  const { readability, signalStrength } = net.me
  if (readability != null && signalStrength != null) {
    parts.push(t('home.net.report', { report: `${readability}${signalStrength}` }))
  }
  return parts.join(' · ')
})

const detailLink = computed(() => {
  const net = featured.value
  if (!net) return null
  if (net.netId) return `/nets/${net.netId}`
  return isMember.value ? '/nets?tab=plan' : null
})

const manageableState = computed<NetState | null>(() => {
  const net = featured.value
  if (!net?.canManage || !net.netId || net.state === 'upcoming') return null
  return net.state
})

function upcomingAction(item: UpcomingNet): { to: string; label: string } | null {
  if (item.netId) return { to: `/nets/${item.netId}`, label: t('home.net.open') }
  return isMember.value ? { to: '/nets?tab=plan', label: t('home.net.openPlan') } : null
}

// Actions (D172)
const isBusy = ref(false)

async function patchNet(path: string, body: Record<string, unknown> | undefined, successKey: string) {
  isBusy.value = true
  try {
    await api.patch(path, body)
    toast.success(t(successKey))
    emit('refresh')
  } catch (error) {
    toast.error(translateError((error as ApiError).message || 'error.serverError'))
  } finally {
    isBusy.value = false
  }
}

function startNet(withOperator: boolean) {
  const id = featured.value?.netId
  if (id) void patchNet(`/net/${id}/start`, { addOperatorAsAttendee: withOperator }, 'netDetail.netStarted')
}

async function endNet() {
  const id = featured.value?.netId
  if (!id || !(await confirm({ description: t('home.net.endConfirm'), confirmLabel: t('home.net.end') }))) return
  await patchNet(`/net/${id}/end`, undefined, 'netDetail.netEnded')
}

const editingNet = shallowRef<InstanceType<typeof EditNetSheet>['$props']['net'] | null>(null)
const showEditSheet = ref(false)

async function openEdit() {
  const id = featured.value?.netId
  if (!id) return
  try {
    editingNet.value = await api.get(`/net/${id}`)
    showEditSheet.value = true
  } catch (error) {
    toast.error(translateError((error as ApiError).message || 'error.serverError'))
  }
}

// Map
const placePoints = shallowRef<(DashboardPlace & { lat: number; lng: number })[]>([])
const geocoded = new Map<string, { lat: number; lng: number } | null>()

const placesKey = computed(() => {
  const net = featured.value
  return net?.state === 'live' && !props.hideMap ? JSON.stringify(net.places) : '[]'
})

async function geocode(place: DashboardPlace) {
  const params = new URLSearchParams({ city: place.city })
  if (place.district) params.set('district', place.district)
  if (place.country) params.set('country', place.country)
  const key = params.toString()
  if (!geocoded.has(key)) {
    try {
      geocoded.set(key, await api.get<{ lat: number; lng: number } | null>(`/qth/geocode?${key}`))
    } catch (error) {
      console.warn('Failed to geocode a place:', error)
      return null
    }
  }
  return geocoded.get(key) ?? null
}

watch(placesKey, async (key) => {
  const points: (DashboardPlace & { lat: number; lng: number })[] = []
  for (const place of JSON.parse(key) as DashboardPlace[]) {
    const coords = place.city ? await geocode(place) : null
    if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
      points.push({ ...place, lat: coords.lat, lng: coords.lng })
    }
  }
  if (key === placesKey.value) placePoints.value = points
}, { immediate: true })

const repeater = computed(() => {
  const c = featured.value?.channels.find((x) => x.kind === 'repeater' && x.latitude != null && x.longitude != null)
  return c ? { lat: Number(c.latitude), lng: Number(c.longitude), location: c.location } : null
})

const mapMarkers = computed<DashboardMapMarker[]>(() => {
  const markers: DashboardMapMarker[] = []
  const r = repeater.value
  if (r) markers.push({ key: 'repeater', kind: 'repeater', lat: r.lat, lng: r.lng, tooltip: r.location ?? undefined })
  if (featured.value?.state === 'live') {
    for (const p of placePoints.value) {
      markers.push({
        key: `${p.city}|${p.district}`,
        kind: 'place',
        lat: p.lat,
        lng: p.lng,
        count: p.count,
        tooltip: `${p.district || p.city}: ${t('home.net.attendees', { n: p.count })}`,
      })
    }
  }
  // The own point alone does not show a map.
  if (markers.length > 0 && ownPoint.value) markers.push({ key: 'own', kind: 'own', ...ownPoint.value })
  return markers
})

const showMap = computed(() => !props.hideMap && mapMarkers.value.length > 0)
watch(
  () => !props.isLoading && !props.loadFailed && !!featured.value && showMap.value,
  (shown) => emit('map', shown),
  { immediate: true },
)

const distanceLine = computed<[number, number][] | null>(() => {
  const r = repeater.value
  const own = ownPoint.value
  if (featured.value?.state === 'live' || !r || !own) return null
  return [[own.lat, own.lng], [r.lat, r.lng]]
})

const mapCaption = computed(() => {
  const net = featured.value
  if (!net) return ''
  if (net.state !== 'live') {
    const r = repeater.value
    const own = ownPoint.value
    return r && own
      ? t('home.net.mapDistance', { km: Math.round(distanceKm(own.lat, own.lng, r.lat, r.lng)) })
      : ''
  }
  const parts: string[] = []
  if (net.attendeeCount != null) parts.push(t('home.net.attendees', { n: net.attendeeCount }))
  const districts = net.places.filter((p) => p.district).length
  if (districts > 0) parts.push(t('home.net.mapDistricts', { d: districts }))
  if (ownPoint.value) parts.push(t('home.disaster.legendYou'))
  return parts.join(' · ')
})
</script>

<template>
  <DashboardWidget :icon="Radio" :title="title" :action="{ to: '/nets', text: t('home.net.all') }">
    <div v-if="isLoading" class="space-y-3 p-4">
      <Skeleton class="h-4 w-40" />
      <Skeleton class="h-6 w-64 max-w-full" />
      <Skeleton class="h-9 w-48" />
      <Skeleton class="h-8 w-full" />
    </div>

    <EmptyState v-else-if="loadFailed" compact variant="error" @retry="emit('refresh')" />

    <div v-else-if="!featured" class="space-y-3 p-4">
      <div>
        <p class="text-lg font-semibold leading-tight">{{ t('home.net.none') }}</p>
        <p v-if="lastCompleted" class="text-sm text-muted-foreground">
          {{ t('home.net.lastHeld', { date: format.longDay(lastCompleted.startedAt) }) }}
        </p>
      </div>
      <div v-if="isMember" class="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" @click="emit('create-net', 'today')">
          <Plus class="size-4" aria-hidden="true" />
          {{ t('home.net.create') }}
        </Button>
        <Button variant="outline" size="sm" @click="emit('create-net', 'scheduled')">
          <Plus class="size-4" aria-hidden="true" />
          {{ t('home.net.createPlan') }}
        </Button>
      </div>
    </div>

    <div v-else :class="showMap ? 'grid lg:grid-cols-2' : ''">
      <div class="min-w-0">
        <div class="flex flex-col gap-3 p-4">
          <div>
            <p class="flex flex-wrap items-center gap-2">
              <StatusDot :tone="featured.state === 'live' ? NET_STATUS_TONE.active : NET_STATUS_TONE.pending">
                {{ featured.state === 'live' ? t('home.net.live') : t('home.net.waiting') }}
              </StatusDot>
              <span v-if="stateText" class="text-xs text-muted-foreground tabular-nums">{{ stateText }}</span>
            </p>
            <p class="mt-1 text-lg font-semibold leading-tight wrap-anywhere">{{ featured.name }}</p>
            <p v-if="byline" class="text-sm text-muted-foreground">{{ byline }}</p>
          </div>

          <dl v-if="channel || channelFields.length > 0" class="space-y-2">
            <div v-if="channel">
              <dt class="text-3xs tracking-wide text-muted-foreground uppercase">{{ frequencyLabel }}</dt>
              <dd class="text-3xl font-bold tabular-nums leading-tight">
                <template v-if="channel.frequency">
                  <span class="select-all">{{ formatFrequency(channel.frequency) ?? channel.frequency }}</span>
                  <span class="text-sm font-medium text-muted-foreground"> MHz</span>
                </template>
                <span v-else class="select-all">{{ channel.echolinkNode }}</span>
              </dd>
            </div>
            <div v-if="channelFields.length > 0" class="flex flex-wrap gap-x-5 gap-y-1">
              <div v-for="field in channelFields" :key="field.label">
                <dt class="text-3xs tracking-wide text-muted-foreground uppercase">{{ field.label }}</dt>
                <dd class="text-sm font-medium tabular-nums">{{ field.value }}</dd>
              </div>
            </div>
          </dl>

          <p v-if="attendance" class="text-sm font-semibold">{{ attendance }}</p>

          <div v-if="manageableState || detailLink" class="flex flex-wrap items-center gap-2 border-t pt-2">
            <template v-if="manageableState === 'live'">
              <Button as-child variant="outline" size="sm">
                <RouterLink :to="`/nets/${featured.netId}`">
                  <UserPlus class="size-4" aria-hidden="true" />
                  {{ t('home.net.addAttendee') }}
                </RouterLink>
              </Button>
              <Button variant="outline" size="sm" :disabled="isBusy" @click="endNet">
                <Square class="size-4" aria-hidden="true" />
                {{ t('home.net.end') }}
              </Button>
            </template>
            <template v-else-if="manageableState === 'today'">
              <DropdownMenu>
                <DropdownMenuTrigger as-child>
                  <Button variant="outline" size="sm" :disabled="isBusy">
                    <Play class="size-4" aria-hidden="true" />
                    {{ t('home.net.start') }}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuItem @select="startNet(true)">{{ t('netDetail.startWithOperator') }}</DropdownMenuItem>
                  <DropdownMenuItem @select="startNet(false)">{{ t('netDetail.startWithoutOperator') }}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="outline" size="sm" @click="openEdit">
                <Settings class="size-4" aria-hidden="true" />
                {{ t('home.net.edit') }}
              </Button>
            </template>
            <Button v-if="detailLink" as-child variant="outline" size="sm" class="ml-auto">
              <RouterLink :to="detailLink">
                {{ t('common.detail') }}
                <ChevronRight class="size-4" aria-hidden="true" />
              </RouterLink>
            </Button>
          </div>
        </div>

        <div v-if="upcoming.length > 0" class="border-t px-1.5">
          <ListGroupHeader :label="t('home.net.upcoming')" :count="upcoming.length" />
          <ListRow
            v-for="item in upcoming"
            :key="item.netId ?? `${item.schedulerId}-${item.scheduledAt}`"
            :title="item.name"
            :subtitle="format.dateTime(item.scheduledAt)"
            :status="item.state === 'live' ? [{ label: t('home.net.live'), tone: NET_STATUS_TONE.active }] : []"
          >
            <template v-if="upcomingAction(item)" #actions>
              <RowLinkButton :to="upcomingAction(item)!.to" :label="upcomingAction(item)!.label" />
            </template>
          </ListRow>
        </div>
      </div>

      <DashboardMap
        v-if="showMap"
        class="h-52 border-t lg:h-auto lg:border-t-0 lg:border-l"
        :markers="[...mapMarkers, ...deviceMarkers]"
        :line="distanceLine"
        :caption="mapCaption"
      />
    </div>
  </DashboardWidget>

  <EditNetSheet v-if="editingNet" v-model:open="showEditSheet" :net="editingNet" @updated="emit('refresh')" />
</template>
