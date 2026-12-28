<script setup lang="ts">
/**
 * The APRS layer of `/map`: markers, density cells, search and the station box. It exists only while
 * the layer is on, so nothing is fetched otherwise.
 */
import { computed, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMediaQuery } from '@vueuse/core'
import { X } from 'lucide-vue-next'
import L, { type Map as LeafletMap } from 'leaflet'
import AprsStationDetails from '@/components/aprs/AprsStationDetails.vue'
import AprsStationSearch from '@/components/aprs/AprsStationSearch.vue'
import { densityColor, hexCells } from '@/components/aprs/hexDensity'
import { createStationIcon } from '@/components/aprs/stationStyle'
import IconButton from '@/components/shared/IconButton.vue'
import LowSheet from '@/components/shared/LowSheet.vue'
import { useAprsStations } from '@/composables/useAprsStations'
import type { AprsSelection, AprsStation } from '@/types/aprs'

const props = defineProps<{
  map: LeafletMap
  /** Classes that place the search field and, on desktop, the station box below it. */
  panelClass?: unknown
}>()

/** Up to this zoom only density cells are drawn. */
const CELLS_ONLY_MAX_ZOOM = 7
/** Up to this zoom cells, with a station alone in its cell drawn as a marker. */
const CELLS_MAX_ZOOM = 10
const PICK_ZOOM = 13

const { t } = useI18n()
const isDesktop = useMediaQuery('(min-width: 1024px)')
const { stations, ownOlder } = useAprsStations()

const searchable = computed(() => [...stations.value, ...ownOlder.value])
const selection = ref<AprsSelection | null>(null)
const selected = computed<AprsStation[]>(() => {
  const current = selection.value
  if (!current) return []
  return searchable.value.filter((station) =>
    current.type === 'station'
      ? station.callSign === current.callSign
      : station.baseCallSign === current.baseCallSign,
  )
})
const title = computed(() => {
  const current = selection.value
  if (!current) return ''
  return current.type === 'station' ? current.callSign : current.baseCallSign
})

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

watch([stations, ownOlder, selection], render, { immediate: true })
props.map.on('moveend', render)

onUnmounted(() => {
  props.map.off('moveend', render)
  markerLayer.remove()
  cellLayer.remove()
})

/** A search result: move to it and open its box. */
function pick(next: AprsSelection) {
  selection.value = next
  const points = selected.value.map((station) => L.latLng(station.latitude, station.longitude))
  if (next.type === 'station' && points[0]) {
    props.map.setView(points[0], Math.max(props.map.getZoom(), PICK_ZOOM))
  } else if (points.length) {
    props.map.fitBounds(L.latLngBounds(points), { padding: [60, 60], maxZoom: PICK_ZOOM })
  }
}
</script>

<template>
  <div :class="['pointer-events-none absolute z-[600] flex flex-col items-start gap-2', props.panelClass]">
    <AprsStationSearch class="pointer-events-auto w-full max-w-64" :stations="searchable" @select="pick" />
    <section
      v-if="isDesktop && selection && selected.length"
      class="pointer-events-auto w-full max-w-72 rounded-lg border bg-background p-3 shadow-md"
      :aria-label="title"
    >
      <div class="mb-2 flex items-center justify-between gap-2">
        <h2 class="truncate font-mono text-sm font-semibold">{{ title }}</h2>
        <IconButton :label="t('common.close')" size="icon-xs" @click="selection = null">
          <X class="size-4" aria-hidden="true" />
        </IconButton>
      </div>
      <!-- Follow (#214 3/4) goes into the `actions` slot of both boxes. -->
      <AprsStationDetails :selection="selection" :stations="selected" />
    </section>
  </div>

  <LowSheet
    v-if="!isDesktop"
    :open="!!selection && selected.length > 0"
    :title="title"
    @update:open="(open) => !open && (selection = null)"
  >
    <AprsStationDetails v-if="selection" :selection="selection" :stations="selected" />
  </LowSheet>
</template>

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
