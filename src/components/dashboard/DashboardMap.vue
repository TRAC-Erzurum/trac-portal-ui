<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { useResizeObserver } from '@vueuse/core'
import L, { type Map as LeafletMap } from 'leaflet'
import { LMap, LMarker, LPolyline, LTileLayer, LTooltip } from '@vue-leaflet/vue-leaflet'
import MapCredit from '@/components/shared/MapCredit.vue'
import 'leaflet/dist/leaflet.css'
import { useTokenColor } from '@/composables'
import { useThemeStore } from '@/stores/theme'
import { withCartoApiKey } from '@/lib/carto'

export interface DashboardMapMarker {
  key: string
  /** `aprs`: one of the viewer's own APRS devices */
  kind: 'repeater' | 'place' | 'branch' | 'own' | 'aprs'
  lat: number
  lng: number
  /** Number inside a `place` marker */
  count?: number
  tooltip?: string
}

const props = defineProps<{
  markers: DashboardMapMarker[]
  /** Dashed line between two points */
  line?: [number, number][] | null
  caption?: string
}>()

const themeStore = useThemeStore()
const tokenColor = useTokenColor()

const isDark = computed(() => themeStore.effectiveTheme === 'dark')
const tileUrl = computed(() =>
  isDark.value
    ? withCartoApiKey('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png')
    : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
)
const BASE = 'grid size-full place-items-center rounded-full border-2 shadow-md text-xs font-bold tabular-nums'
function icon(marker: DashboardMapMarker): L.DivIcon {
  const size = marker.kind === 'repeater' || marker.kind === 'place' ? 24 : 16
  const html = {
    own: `<div class="${BASE} border-card bg-primary"></div>`,
    branch: `<div class="${BASE} border-card bg-muted-foreground"></div>`,
    aprs: `<div class="${BASE} border-primary bg-card"></div>`,
    repeater: `<div class="${BASE} border-card bg-foreground text-background">R</div>`,
    place: `<div class="${BASE} border-foreground bg-card text-foreground">${Number(marker.count ?? 0)}</div>`,
  }[marker.kind]
  return L.divIcon({ className: '', html, iconSize: [size, size], iconAnchor: [size / 2, size / 2] })
}

const bounds = computed(() =>
  L.latLngBounds(props.markers.map((m) => [m.lat, m.lng] as [number, number])),
)
// Branch markers are whole cities: stay further out than for a repeater or a district.
const maxFitZoom = computed(() => (props.markers.some((m) => m.kind === 'branch') ? 9 : 13))
// The map is rebuilt only when the points move, so a silent refresh keeps the user's view.
const boundsKey = computed(() => bounds.value.toBBoxString())
/** City scale: a single point has no area to fit. */
const SINGLE_MARKER_ZOOM = 11

// Leaflet only follows window resizes; the box also grows with a stretched card.
const leaflet = shallowRef<LeafletMap>()
useResizeObserver(useTemplateRef<HTMLElement>('box'), () => leaflet.value?.invalidateSize())

// `LMap` does not apply its `bounds` prop when it creates the map, so the view is set here.
function setInitialView(map: LeafletMap) {
  leaflet.value = map
  const [first, ...rest] = props.markers
  if (!first) return
  if (!rest.length) map.setView([first.lat, first.lng], SINGLE_MARKER_ZOOM)
  else map.fitBounds(bounds.value, { padding: [28, 28], maxZoom: maxFitZoom.value })
}
</script>

<template>
  <div class="flex flex-col">
    <div ref="box" data-grow class="relative isolate min-h-52 flex-1">
      <LMap
        :key="boundsKey"
        :use-global-leaflet="true"
        :options="{ attributionControl: false, scrollWheelZoom: false }"
        class="absolute! inset-0"
        @ready="setInitialView"
      >
        <LTileLayer :url="tileUrl" />
        <LPolyline
          v-if="line"
          :lat-lngs="line"
          :color="tokenColor('foreground')"
          :weight="2"
          dash-array="4 6"
        />
        <LMarker
          v-for="marker in markers"
          :key="marker.key"
          :lat-lng="[marker.lat, marker.lng]"
          :icon="(icon(marker) as any)"
          :z-index-offset="marker.kind === 'own' ? 100 : 0"
        >
          <LTooltip v-if="marker.tooltip">{{ marker.tooltip }}</LTooltip>
        </LMarker>
        <MapCredit :tile-url="tileUrl" />
      </LMap>
    </div>
    <p v-if="caption" class="border-t px-3 py-1.5 text-xs text-muted-foreground">{{ caption }}</p>
  </div>
</template>
