<script setup lang="ts">
/**
 * The APRS layer of `/map`: markers, density cells, the station box and following with
 * tracks. It exists only while the layer is on, so nothing is fetched otherwise and following ends
 * with it.
 */
import { computed, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMediaQuery } from '@vueuse/core'
import L, { type Map as LeafletMap } from 'leaflet'
import AprsMapPopup from '@/components/aprs/AprsMapPopup.vue'
import AprsStationActions from '@/components/aprs/AprsStationActions.vue'
import AprsStationDetails from '@/components/aprs/AprsStationDetails.vue'
import AprsStationHeader from '@/components/aprs/AprsStationHeader.vue'
import { densityColor, hexCells } from '@/components/aprs/hexDensity'
import { createStationIcon } from '@/components/aprs/stationStyle'
import LowSheet from '@/components/shared/LowSheet.vue'
import SegmentedControl from '@/components/shared/SegmentedControl.vue'
import { Button } from '@/components/ui/button'
import { APRS_TRACK_RANGES, matchesSelection, useAprsFollow } from '@/composables/useAprsFollow'
import { useAprsStations } from '@/composables/useAprsStations'
import type { AprsSelection, AprsStation } from '@/types/aprs'

const props = defineProps<{
  map: LeafletMap
  /** Classes that place the following banner. */
  panelClass?: unknown
  /** Call sign with SSID whose box opens once it is known. */
  focusStation?: string | null
}>()

/** Up to this zoom only density cells are drawn. */
const CELLS_ONLY_MAX_ZOOM = 7
/** Up to this zoom cells, with a station alone in its cell drawn as a marker. */
const CELLS_MAX_ZOOM = 10
const PICK_ZOOM = 13

const { t } = useI18n()
const isDesktop = useMediaQuery('(min-width: 1024px)')
const { stations, ownOlder } = useAprsStations()

const { following, followed, range, follow, setRange, stop } = useAprsFollow(props.map, stations, ownOlder, PICK_ZOOM)

const searchable = computed(() => [...stations.value, ...ownOlder.value])
/** Everything a box can be open for, with followed stations that left the lists. */
const known = computed(() => {
  const listed = new Set(searchable.value.map((station) => station.callSign))
  return [...searchable.value, ...followed.value.filter((station) => !listed.has(station.callSign))]
})
const selection = ref<AprsSelection | null>(null)
const selected = computed<AprsStation[]>(() => {
  const current = selection.value
  if (!current) return []
  return known.value.filter((station) => matchesSelection(current, station))
})
const nameOf = (target: AprsSelection | null) =>
  !target ? '' : target.type === 'station' ? target.callSign : target.baseCallSign
const title = computed(() => nameOf(selection.value))
const single = computed(() => (selection.value?.type === 'station' ? selected.value[0] : undefined))
const followedName = computed(() => nameOf(following.value))
const isFollowed = computed(
  () => selection.value?.type === following.value?.type && title.value === followedName.value,
)

/** The desktop box sits at its station; a call sign's at the one heard last. */
const anchor = computed<[number, number] | null>(() => {
  const [first, ...rest] = selected.value
  if (!first) return null
  const newest = rest.reduce(
    (best, station) => (Date.parse(station.lastHeardAt) > Date.parse(best.lastHeardAt) ? station : best),
    first,
  )
  return [newest.latitude, newest.longitude]
})

const panel = useTemplateRef<HTMLElement>('panel')
const coveredTop = () => panel.value?.getBoundingClientRect().bottom ?? 0

/** Ranges are offered for the caller's own stations only. */
const ownFollowed = computed(() => followed.value.length > 0 && followed.value.every((station) => station.own))
const rangeOptions = computed(() =>
  APRS_TRACK_RANGES.map((value) => ({ value, label: t(`aprs.map.range${value}`) })),
)

/** Closes the box so that the map is free. */
function followSelection() {
  if (!selection.value) return
  follow(selection.value)
  selection.value = null
}

const markerLayer = L.layerGroup().addTo(props.map)
const cellLayer = L.layerGroup().addTo(props.map)
const markers = new Map<string, L.Marker>()

function renderMarkers(list: AprsStation[]) {
  const wanted = new Set(list.map((station) => station.callSign))
  for (const [callSign, marker] of markers) {
    if (wanted.has(callSign)) continue
    markerLayer.removeLayer(marker)
    markers.delete(callSign)
  }
  for (const station of list) {
    const icon = createStationIcon(station)
    const existing = markers.get(station.callSign)
    if (existing) {
      existing.setLatLng([station.latitude, station.longitude])
      // Replacing an unchanged icon would swallow a click in progress.
      if ((existing.getIcon() as L.DivIcon).options.html !== icon.options.html) existing.setIcon(icon)
      continue
    }
    const marker = L.marker([station.latitude, station.longitude], { icon, title: station.callSign })
    marker.on('click', () => { selection.value = { type: 'station', callSign: station.callSign } })
    marker.addTo(markerLayer)
    markers.set(station.callSign, marker)
  }
}

function render() {
  const zoom = props.map.getZoom()
  const drawn: AprsStation[] = []
  cellLayer.clearLayers()

  if (following.value) {
    renderMarkers(followed.value)
    return
  }

  if (zoom > CELLS_MAX_ZOOM) {
    drawn.push(...stations.value)
  } else {
    const bounds = props.map.getBounds()
    const inView = stations.value.filter((station) => bounds.contains([station.latitude, station.longitude]))
    for (const cell of hexCells(props.map, inView)) {
      if (zoom > CELLS_ONLY_MAX_ZOOM && cell.stations.length === 1) {
        drawn.push(cell.stations[0]!)
        continue
      }
      // Cells swallow clicks so that they do not select a locator.
      L.polygon(cell.corners, {
        color: '#fff',
        weight: 1,
        fillColor: densityColor(cell.stations.length / inView.length),
        fillOpacity: 0.75,
        bubblingMouseEvents: false,
      }).addTo(cellLayer)
    }
  }

  // Own stations older than the map's 24 hours are drawn only while selected.
  drawn.push(...selected.value.filter((station) => ownOlder.value.includes(station)))
  renderMarkers(drawn)
}

watch([stations, ownOlder, selection, followed], render, { immediate: true })
props.map.on('moveend', render)

onUnmounted(() => {
  props.map.off('moveend', render)
  markerLayer.remove()
  cellLayer.remove()
})

/** The sheet covers the bottom of a phone's map. */
const sheetHeight = ref(0)

function center() {
  if (!anchor.value) return
  props.map.panTo(anchor.value, { animate: false })
  if (!isDesktop.value) props.map.panBy([0, sheetHeight.value / 2], { animate: false })
}

const stopWaiting = watch(searchable, (list) => {
  const wanted = props.focusStation?.toUpperCase()
  if (!wanted || !list.some((station) => station.callSign === wanted)) return
  pick({ type: 'station', callSign: wanted })
  stopWaiting()
})

/** A search result: move to it and open its box. */
function pick(next: AprsSelection) {
  selection.value = next
  const points = selected.value.map((station) => L.latLng(station.latitude, station.longitude))
  if (next.type === 'station' && points[0]) {
    props.map.setView(points[0], Math.max(props.map.getZoom(), PICK_ZOOM), { animate: false })
  } else if (points.length) {
    props.map.fitBounds(L.latLngBounds(points), { padding: [60, 60], maxZoom: PICK_ZOOM, animate: false })
  }
}

/** For the map's search field. */
defineExpose({ searchable, followedName, pick, stop })
</script>

<template>
  <div ref="panel" :class="['pointer-events-none absolute z-[600] flex flex-col items-start gap-2', props.panelClass]">
    <div v-if="following" class="pointer-events-auto w-full max-w-72 space-y-2 rounded-lg border bg-background p-3 shadow-md">
      <div class="flex items-center justify-between gap-2">
        <p class="min-w-0 text-sm font-medium" role="status">{{ t('aprs.map.following', { name: followedName }) }}</p>
        <Button variant="outline" size="sm" class="shrink-0" @click="stop">{{ t('aprs.map.stopFollowing') }}</Button>
      </div>
      <SegmentedControl
        v-if="ownFollowed"
        :model-value="range"
        :options="rangeOptions"
        :aria-label="t('aprs.map.following', { name: followedName })"
        @update:model-value="setRange"
      />
    </div>
  </div>

  <AprsMapPopup
    v-if="isDesktop"
    :map="props.map"
    :target="selection"
    :position="anchor"
    :title="title"
    :covered-top="coveredTop"
    @close="selection = null"
  >
    <template v-if="single" #heading>
      <AprsStationHeader :station="single" />
    </template>
    <template v-if="selection && selected.length">
      <AprsStationDetails :selection="selection" :stations="selected" />
      <AprsStationActions
        class="mt-3"
        :followed="isFollowed"
        :equipment="single?.equipment"
        @follow="followSelection"
        @unfollow="stop"
        @center="center"
      />
    </template>
  </AprsMapPopup>

  <LowSheet
    v-else
    :open="!!selection && selected.length > 0"
    :title="title"
    @update:open="(open) => !open && (selection = null)"
    @resize="(height) => (sheetHeight = height || sheetHeight)"
  >
    <template v-if="single" #heading>
      <AprsStationHeader :station="single" />
    </template>
    <AprsStationDetails v-if="selection && selected.length" :selection="selection" :stations="selected" />
    <template #footer>
      <AprsStationActions
        class="w-full"
        :followed="isFollowed"
        :equipment="single?.equipment"
        @follow="followSelection"
        @unfollow="stop"
        @center="center"
      />
    </template>
  </LowSheet>
</template>

<!-- Marker HTML is built by `stationStyle.ts`, outside any scoped component. -->
<style>
.aprs-marker {
  background: none;
  border: none;
}
.aprs-dot {
  position: relative;
  display: block;
  width: 32px;
  height: 32px;
  border-width: 2px;
  border-style: solid;
  border-radius: 9999px;
}
.aprs-glyph {
  position: absolute;
  top: 2px;
  left: 2px;
  display: flex;
  width: 24px;
  height: 24px;
  align-items: center;
  justify-content: center;
  background-repeat: no-repeat;
}
.aprs-label {
  position: absolute;
  top: 33px;
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  border-radius: 4px;
  background: var(--background);
  color: var(--foreground);
  padding: 0 4px;
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
}
</style>
