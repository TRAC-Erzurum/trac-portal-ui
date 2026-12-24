<script setup lang="ts">
import { computed, h, nextTick, onBeforeUnmount, ref, render, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormat, useTokenColor } from '@/composables'
import L from 'leaflet'
import { LMap, LTileLayer } from '@vue-leaflet/vue-leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import 'leaflet.markercluster'
import { EmptyState } from '@/components/shared'
import { useThemeStore } from '@/stores/theme'
import type { ColorToken } from '@/lib/css-color'
import { withCartoApiKey } from '@/lib/carto'
import { getObservationTypeIcon } from '@/lib/observation-icons'
import { ROOT_OBSERVATION_TYPES } from '@/lib/observation-hierarchy'
import type { ObservationType, RankedObservation } from '@/types/disaster'

const TURKEY_CENTER: [number, number] = [39.93, 32.85]
const MAP_ZOOM = 6

/** Category tokens of the marker layer, with `primary-foreground` icons on top. */
const TYPE_TOKEN: Partial<Record<ObservationType, ColorToken>> = {
  COLLAPSED_BUILDING: 'destructive',
  DAMAGED_BUILDING: 'severity-high',
  ROAD_BLOCKED: 'warning',
  INFRASTRUCTURE_FAILURE: 'chart-2',
  ASSEMBLY_AREA: 'success',
  MEDICAL_POINT: 'info',
  OTHER: 'muted-foreground',
}
const DEFAULT_TOKEN: ColorToken = 'muted-foreground'

const props = withDefaults(
  defineProps<{
    observations: RankedObservation[]
    highlightedId?: string | null
    allowCreate?: boolean
    /** The viewer's own position, drawn as a primary dot and kept in view. */
    ownPoint?: { lat: number; lng: number } | null
    /** A marker click emits `select` at once instead of opening the popup. */
    selectOnClick?: boolean
  }>(),
  {
    highlightedId: null,
    allowCreate: false,
    ownPoint: null,
    selectOnClick: false,
  },
)

const emit = defineEmits<{
  select: [id: string]
  createAt: [payload: { lat: number; lng: number; type: ObservationType }]
}>()

const { t } = useI18n()
const { time } = useFormat()
const themeStore = useThemeStore()
const tokenColor = useTokenColor()

const markerColors = computed(() => ({
  icon: tokenColor('primary-foreground'),
  border: tokenColor('card'),
  types: Object.fromEntries(
    Object.entries(TYPE_TOKEN).map(([type, token]) => [type, tokenColor(token)]),
  ) as Partial<Record<ObservationType, string>>,
  fallback: tokenColor(DEFAULT_TOKEN),
}))

const mapRef = ref<{ leafletObject: L.Map } | null>(null)
let clusterGroup: L.LayerGroup | null = null
const markersById = new Map<string, L.Marker>()
let ownMarker: L.Marker | null = null

function iconSvgHtml(type: ObservationType, color: string): string {
  const comp = getObservationTypeIcon(type)
  const container = document.createElement('div')
  render(h(comp, { size: 16, color, 'stroke-width': 2.5 }), container)
  const html = container.innerHTML
  render(null, container)
  return html
}

function buildIcon(type: ObservationType, dimmed: boolean, critical = false): L.DivIcon {
  const size = critical ? 40 : 30
  const { icon, border, types, fallback } = markerColors.value
  const color = types[type] ?? fallback
  // Closed and refuted groups stay visible but recede.
  const opacity = dimmed ? 0.45 : 1
  return L.divIcon({
    className: '',
    html: `<div class="shadow-md" style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2px solid ${border};opacity:${opacity};">${iconSvgHtml(type, icon)}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2 + 2)],
  })
}

function locationText(obs: RankedObservation): string {
  if (obs.locationLabel != null) return obs.locationLabel
  if (!hasCoordinates(obs)) return '-'
  return `${obs.lat.toFixed(4)}, ${obs.lng.toFixed(4)}`
}

function isDimmed(obs: RankedObservation): boolean {
  return obs.groupStatus === 'CLOSED' || obs.groupStatus === 'REFUTED'
}

function statusText(obs: RankedObservation): string | null {
  if (obs.groupStatus == null) return null
  return t(`disaster.recordStatus.${obs.groupStatus}`)
}

function buildPopup(obs: RankedObservation): HTMLElement {
  const el = document.createElement('div')
  el.className = 'w-47.5'

  const title = document.createElement('p')
  title.className = 'flex items-center gap-1.5 pr-5 text-sm font-semibold text-foreground'
  const titleIcon = document.createElement('span')
  titleIcon.className = 'text-muted-foreground shrink-0 inline-flex'
  titleIcon.innerHTML = iconSvgHtml(obs.type, 'currentColor')
  const titleText = document.createElement('span')
  titleText.textContent = t(`disaster.observationType.${obs.type}`)
  title.appendChild(titleIcon)
  title.appendChild(titleText)

  const loc = document.createElement('p')
  loc.className = 'mt-1 mb-2 text-xs text-muted-foreground'
  loc.textContent = locationText(obs)

  const status = document.createElement('p')
  status.className = 'mb-1 text-xs font-medium text-foreground'
  const openCount = obs.openCount ?? 0
  if (openCount > 1) {
    status.textContent = `${t('disaster.openReports', { n: openCount })} · ${statusText(obs) ?? ''}`.trim()
  } else if (obs.latestFollowUp) {
    status.textContent = `${t(`disaster.observationType.${obs.latestFollowUp.type}`)} · ${time(obs.latestFollowUp.eventTime)}`
  } else {
    status.textContent = statusText(obs) ?? ''
  }

  const confidence = document.createElement('p')
  confidence.className = 'mb-3 text-xs text-muted-foreground'
  confidence.textContent = t(`disaster.confidence.${obs.confidenceLabel}`)

  const btn = document.createElement('button')
  btn.type = 'button'
  btn.textContent = t('common.detail')
  btn.className =
    'w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border bg-background text-foreground hover:bg-muted transition-colors text-xs font-medium'
  btn.addEventListener('click', () => {
    emit('select', obs.id)
    mapRef.value?.leafletObject.closePopup()
  })

  el.appendChild(title)
  el.appendChild(loc)
  el.appendChild(status)
  el.appendChild(confidence)
  el.appendChild(btn)
  return el
}

function buildCreatePopup(latlng: L.LatLng): HTMLElement {
  const el = document.createElement('div')
  el.className = 'w-65 max-w-[80vw]'

  const title = document.createElement('p')
  title.className = 'mb-2 pr-5 text-sm font-semibold text-foreground'
  title.textContent = t('disaster.addHere')
  el.appendChild(title)

  const grid = document.createElement('div')
  grid.className = 'grid grid-cols-2 gap-2'

  for (const type of ROOT_OBSERVATION_TYPES) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className =
      'flex items-center gap-2 px-2.5 py-2 rounded-md border bg-background text-foreground hover:bg-muted transition-colors text-xs font-medium text-left'

    const iconSpan = document.createElement('span')
    iconSpan.className = 'text-muted-foreground shrink-0 inline-flex'
    iconSpan.innerHTML = iconSvgHtml(type, 'currentColor')

    const label = document.createElement('span')
    label.className = 'leading-tight'
    label.textContent = t(`disaster.observationType.${type}`)

    btn.appendChild(iconSpan)
    btn.appendChild(label)
    btn.addEventListener('click', () => {
      emit('createAt', { lat: latlng.lat, lng: latlng.lng, type })
      mapRef.value?.leafletObject.closePopup()
    })
    grid.appendChild(btn)
  }

  el.appendChild(grid)
  return el
}

function onMapClick(e: L.LeafletMouseEvent) {
  if (!props.allowCreate) return
  const map = mapRef.value?.leafletObject
  if (!map) return
  L.popup({ minWidth: 220, className: 'trac-map-popup' })
      .setLatLng(e.latlng)
    .setContent(buildCreatePopup(e.latlng))
    .openOn(map as unknown as L.Map)
}

const tileLayerUrl = computed(() => {
  const isDark = themeStore.effectiveTheme === 'dark'
  return isDark
    ? withCartoApiKey('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png')
    : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
})

const tileLayerAttribution = computed(() =>
  themeStore.effectiveTheme === 'dark' ? '© OpenStreetMap © CARTO' : undefined,
)

type LocatedObservation = RankedObservation & { lat: number; lng: number }

function hasCoordinates(obs: RankedObservation): obs is LocatedObservation {
  return typeof obs.lat === 'number' && typeof obs.lng === 'number'
}

// Observations saved with a city/district only have no coordinates and are not plotted.
const plottedObservations = computed(() => props.observations.filter(hasCoordinates))

const mapCenter = computed((): [number, number] => {
  const plotted = plottedObservations.value
  if (plotted.length === 0) return TURKEY_CENTER
  const lat = plotted.reduce((s, o) => s + o.lat, 0) / plotted.length
  const lng = plotted.reduce((s, o) => s + o.lng, 0) / plotted.length
  return [lat, lng]
})

function clearMarkers() {
  markersById.clear()
  ownMarker?.remove()
  ownMarker = null
  if (clusterGroup && mapRef.value?.leafletObject) {
    mapRef.value.leafletObject.removeLayer(clusterGroup)
    clusterGroup = null
  }
}

function renderMarkers() {
  const map = mapRef.value?.leafletObject
  if (!map) return

  clearMarkers()
  const plotted = plottedObservations.value
  if (plotted.length === 0) return

  const own = props.ownPoint
  if (own) {
    ownMarker = L.marker([own.lat, own.lng], {
      icon: L.divIcon({
        className: '',
        html: '<div class="size-full rounded-full border-2 border-card bg-primary shadow-md"></div>',
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      }),
      interactive: false,
    }).addTo(map as unknown as L.Map)
  }

  const markerClusterGroupFn = (
    L as typeof L & {
      markerClusterGroup?: (opts?: Record<string, unknown>) => L.LayerGroup
    }
  ).markerClusterGroup
  if (!markerClusterGroupFn) return
  clusterGroup = markerClusterGroupFn({
    showCoverageOnHover: false,
    maxClusterRadius: 50,
    iconCreateFunction: (cluster: { getChildCount: () => number }) =>
      L.divIcon({
        className: '',
        html: `<div class="trac-cluster shadow-md">${cluster.getChildCount()}</div>`,
        iconSize: [38, 38],
        iconAnchor: [19, 19],
      }),
  })
  for (const obs of plotted) {
    const marker = L.marker([obs.lat, obs.lng], {
      icon: buildIcon(obs.type, isDimmed(obs), obs.severity === 'CRITICAL'),
    })
    if (props.selectOnClick) marker.on('click', () => emit('select', obs.id))
    else marker.bindPopup(buildPopup(obs), { closeButton: true, minWidth: 160, className: 'trac-map-popup' })
    markersById.set(obs.id, marker)
    clusterGroup.addLayer(marker)
  }
  map.addLayer(clusterGroup)

  const points = plotted.map(o => [o.lat, o.lng] as [number, number])
  if (own) points.push([own.lat, own.lng])
  if (points.length === 1) {
    map.setView(points[0]!, 14)
  } else {
    const bounds = L.latLngBounds(points)
    map.fitBounds(bounds, { padding: [24, 24], maxZoom: 14 })
  }
}

function onMapReady() {
  const map = mapRef.value?.leafletObject
  if (map) map.on('click', onMapClick)
  renderMarkers()
}

function focusObservation(id: string) {
  const map = mapRef.value?.leafletObject
  const marker = markersById.get(id)
  if (!map || !marker) return

  const group = clusterGroup as (L.LayerGroup & {
    zoomToShowLayer?: (layer: L.Marker, callback: () => void) => void
  }) | null

  if (group?.zoomToShowLayer) {
    group.zoomToShowLayer(marker, () => marker.openPopup())
  } else {
    map.setView(marker.getLatLng(), Math.max(map.getZoom(), 14))
    marker.openPopup()
  }
}

watch(() => props.observations, () => {
  nextTick(() => renderMarkers())
}, { deep: true })

// Theme change: recolor the existing markers without moving the view.
watch(markerColors, () => {
  for (const obs of plottedObservations.value) {
    markersById.get(obs.id)?.setIcon(buildIcon(obs.type, isDimmed(obs), obs.severity === 'CRITICAL'))
  }
})

watch(() => props.highlightedId, (id) => {
  if (!id) return
  nextTick(() => focusObservation(id))
})

onBeforeUnmount(() => {
  clearMarkers()
})

const mapOptions = {
  dragging: true,
  scrollWheelZoom: true,
  doubleClickZoom: true,
  zoomControl: true,
}
</script>

<template>
  <EmptyState
    v-if="observations.length === 0 && !allowCreate"
    class="rounded-lg border"
    :message="t('disaster.mapEmpty')"
  />
  <div v-else class="h-72 lg:h-[34rem] rounded-lg overflow-hidden border">
    <LMap
      ref="mapRef"
      :use-global-leaflet="true"
      :center="mapCenter"
      :zoom="MAP_ZOOM"
      class="size-full"
      :options="mapOptions"
      @ready="onMapReady"
    >
      <LTileLayer :url="tileLayerUrl" :attribution="tileLayerAttribution" />
    </LMap>
  </div>
</template>

<style>
/* Themed cluster bubble with a readable count */
.trac-cluster {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 9999px;
  background: var(--primary);
  color: var(--primary-foreground);
  border: 2px solid var(--card);
  font-weight: 700;
  font-size: 14px;
  line-height: 1;
}

/* Our popups: override the global Leaflet popup tweaks so they stay readable */
.trac-map-popup.leaflet-popup {
  opacity: 1 !important;
}

.trac-map-popup .leaflet-popup-content-wrapper {
  background: var(--popover);
  color: var(--popover-foreground);
  border: 1px solid var(--border);
  border-radius: 12px;
  box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
}

.trac-map-popup .leaflet-popup-content {
  margin: 14px 16px !important;
}

.trac-map-popup .leaflet-popup-tip {
  background: var(--popover);
  border: 1px solid var(--border);
}

.trac-map-popup a.leaflet-popup-close-button {
  display: block !important;
  color: var(--muted-foreground);
  padding: 8px 8px 0 0;
}
</style>
