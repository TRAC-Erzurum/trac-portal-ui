<script setup lang="ts">
import { DetailSheet, IconButton } from '@/components/shared'
import { ref, computed, watch, nextTick, onMounted, onUnmounted, useTemplateRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  ArrowLeft,
  Clock,
  Compass,
  Copy,
  Crosshair,
  Globe,
  Layers,
  MapPin,
  Mountain,
  Ruler,
  Search,
  Share2,
  X
} from 'lucide-vue-next'
import L from 'leaflet'
import { LMap, LTileLayer, LMarker, LPopup, LPolyline } from '@vue-leaflet/vue-leaflet'
import MapCredit from '@/components/shared/MapCredit.vue'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import 'leaflet.markercluster'
import AppFooter from '@/components/layout/AppFooter.vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import { useResizeObserver } from '@vueuse/core'
import MapSearchPanel from '@/components/shared/MapSearchPanel.vue'
import MapSelectionBanner from '@/components/shared/MapSelectionBanner.vue'
import { useMapMeasurement, formatDistance } from '@/composables/useMapMeasurement'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useCookieConsentStore } from '@/stores/cookieConsent'
import { useThemeStore } from '@/stores/theme'
import { useAuthStore } from '@/stores/auth'
import { withCartoApiKey } from '@/lib/carto'
import { buildUsageBlock } from '@/lib/channel-usage'
import { api } from '@/lib/api'
import { usePlaceLookup } from '@/composables/usePlaceLookup'
import { useAprs, useFormat, useTokenColor } from '@/composables'
import { formatCommunicationChannelLabel } from '@/lib/formatters'
import {
  getZoomForLocatorLength,
  nativeWGS84ToMaidenhead,
  parseLocatorForMap,
  WGS84ToMaidenhead,
  getMapLocatorUrl,
  formatLatLngDMS,
  approximateUtcOffsetFromLng
} from '@/lib/maidenhead'
import type { CommunicationChannel } from '@/types/communication-channel'
import type { Map as LeafletMap } from 'leaflet'
import { toast } from 'vue-sonner'

const TURKEY_CENTER: [number, number] = [39.93, 32.85]
const TURKEY_ZOOM = 6

const MAP_LAYER_STORAGE_KEY = 'trac-map-layer'
const MAP_LAYER_TTL_MS = 60 * 60 * 1000
const SEARCH_DEBOUNCE_MS = 400
const LOCATOR_SEARCH_MIN_LEN = 2
const LOCATOR_SEARCH_MAX_LEN = 10

/** Röle: küçük kule ikonu, 16x16 — yakınlaştırınca görünür */
const REPEATER_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4.9 16.1C1 12.2 1 5.8 4.9 1.9"/><path d="M7.8 4.7a6.14 6.14 0 0 0-.8 7.5"/><path d="M16.2 4.7a6.14 6.14 0 0 1 .8 7.5"/><path d="M19.1 1.9a10.56 10.56 0 0 1 0 14.2"/><circle cx="12" cy="9" r="2"/><path d="M12 11v7"/></svg>'
/** APRS: küçük navigasyon ikonu, 14x14 */
const APRS_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>'

const tokenColor = useTokenColor()

const CHANNEL_ICON_TOKENS = {
  repeater: 'info',
  aprs: 'severity-high',
} as const

function createChannelIcon(type: 'repeater' | 'aprs'): L.DivIcon {
  const svg = type === 'aprs' ? APRS_ICON_SVG : REPEATER_ICON_SVG
  const color = tokenColor(CHANNEL_ICON_TOKENS[type])
  const bg = tokenColor('card')
  return L.divIcon({
    className: 'channel-marker-icon',
    html: `<div class="channel-marker-dot" style="background:${bg};border-color:${color};color:${color}">${svg}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })
}

const repeaterIcon = computed(() => createChannelIcon('repeater'))
const aprsIcon = computed(() => createChannelIcon('aprs'))

/** Tıklanan noktada sadece popup gösterilir; pin yok. Ok tam tıklanan noktayı gösterir. */
const selectionMarkerIcon = L.divIcon({
  className: 'selection-marker-invisible',
  html: '',
  iconSize: [0, 0],
  iconAnchor: [0, 0],
})

function createClusterIcon(cluster: any): L.DivIcon {
  const count = cluster.getChildCount()
  let sizeClass = 'channel-cluster-small'
  let size = 36
  if (count >= 50) { sizeClass = 'channel-cluster-large'; size = 48 }
  else if (count >= 10) { sizeClass = 'channel-cluster-medium'; size = 42 }
  return L.divIcon({
    html: `<div class="channel-cluster ${sizeClass}"><span>${count}</span></div>`,
    className: 'channel-cluster-icon',
    iconSize: [size, size],
  })
}

// ---- Programmatic cluster layer ----
let channelClusterGroup: any = null

const { t, locale } = useI18n()
const { number } = useFormat()
const { resolvePlace } = usePlaceLookup()
const route = useRoute()
const router = useRouter()
const themeStore = useThemeStore()
const authStore = useAuthStore()
const { refresh: refreshAprs, lastHeardSquare } = useAprs()
watch(() => authStore.user?.id, () => void refreshAprs(), { immediate: true })
/** Signed in, the map renders inside the app shell; signed out it keeps its own full-screen chrome. */
const isSignedIn = computed(() => authStore.isAuthenticated)
const shellProps = computed(() =>
  isSignedIn.value ? { fullBleed: true } : { class: 'fixed inset-0 z-0 flex flex-col bg-background' },
)
const cookieStore = useCookieConsentStore()

type MapBaseLayer = 'standard' | 'satellite' | 'terrain'
const LAYERS: MapBaseLayer[] = ['standard', 'satellite', 'terrain']

function getStoredMapLayer(): MapBaseLayer | null {
  if (!cookieStore.isAllAllowed) return null
  try {
    const raw = localStorage.getItem(MAP_LAYER_STORAGE_KEY)
    if (!raw) return null
    const { layer, expiresAt } = JSON.parse(raw) as { layer: string; expiresAt: number }
    if (typeof expiresAt !== 'number' || Date.now() > expiresAt) return null
    if (LAYERS.includes(layer as MapBaseLayer)) return layer as MapBaseLayer
    return null
  } catch {
    return null
  }
}

function setStoredMapLayer(layer: MapBaseLayer) {
  if (!cookieStore.isAllAllowed) return
  try {
    localStorage.setItem(
      MAP_LAYER_STORAGE_KEY,
      JSON.stringify({ layer, expiresAt: Date.now() + MAP_LAYER_TTL_MS })
    )
  } catch {
    // ignore
  }
}

const storedLayer = getStoredMapLayer()
const mapBaseLayer = ref<MapBaseLayer>(storedLayer ?? 'standard')
if (storedLayer) setStoredMapLayer(storedLayer)

function cycleMapBaseLayer() {
  const i = LAYERS.indexOf(mapBaseLayer.value)
  const next = LAYERS[(i + 1) % LAYERS.length]
  if (next) {
    mapBaseLayer.value = next
    setStoredMapLayer(next)
  }
}

const mapBaseLayerLabel = computed(() => t(`map.layer${mapBaseLayer.value === 'standard' ? 'Standard' : mapBaseLayer.value === 'satellite' ? 'Satellite' : 'Terrain'}`))

const tileLayerUrl = computed(() => {
  if (mapBaseLayer.value === 'satellite') {
    return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
  }
  if (mapBaseLayer.value === 'terrain') {
    return 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png'
  }
  const isDark = themeStore.effectiveTheme === 'dark'
  return isDark
    ? withCartoApiKey('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png')
    : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
})
const satelliteLabelsUrl = withCartoApiKey('https://{s}.basemaps.cartocdn.com/light_only_labels/{z}/{x}/{y}{r}.png')

const center = ref<[number, number]>(TURKEY_CENTER)
const zoom = ref(TURKEY_ZOOM)
const selectedLocator = ref<string | null>(null)
const selectedLatLng = ref<[number, number] | null>(null)
/** Harita tıklanınca URL'i biz set ediyoruz; watch selectedLatLng'i değiştirmesin (tıklanan nokta kalsın) */
const locatorSetByClick = ref(false)
const markerRef = ref<{ leafletObject: { openPopup: () => void } } | null>(null)
const mapRef = ref<LeafletMap | null>(null)
const elevationMeters = ref<number | null>(null)
const addressPlace = ref<{
  country: string
  province: string
  district: string
  displayName?: string
} | null>(null)
const addressLoading = ref(false)
const addressCache = new Map<string, { country: string; province: string; district: string; displayName?: string }>()
const addressExpanded = ref(false)
const elevationLoading = ref(false)
const coordModeDMS = ref(false)
const elevationCache = new Map<string, number>()
const mouseMapLatLng = ref<[number, number] | null>(null)
const locatorSearchQuery = ref('')
let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null

/* ---- Search panel state ---- */
const mobileSheetOpen = ref(false)
const desktopPanelOpen = ref(false)

/* ---- Measurement state (shared with MapSearchPanel; survives panel/sheet unmounts) ---- */
const {
  pointA: measureA,
  pointB: measureB,
  selectingPoint,
  selectionOrigin,
  panelTab,
  distanceM,
  setPoint: setMeasurePoint,
  startSelecting,
  cancelSelecting,
  resetMeasurement,
} = useMapMeasurement()

const isMobileViewport = () => window.innerWidth < 1024

function openSearchPanel() {
  if (window.innerWidth >= 1024) {
    desktopPanelOpen.value = true
  } else {
    mobileSheetOpen.value = true
  }
}

/** Leaflet must recalculate when its container resizes: search panel, app sidebar, window. */
const mapAreaRef = useTemplateRef<HTMLElement>('mapAreaRef')
useResizeObserver(mapAreaRef, () => mapRef.value?.invalidateSize())

/** Custom circle-with-letter DivIcon for A/B measurement markers */
function createPointIcon(letter: string, color: string): L.DivIcon {
  return L.divIcon({
    className: 'measurement-marker-icon',
    html: `<div class="flex items-center justify-center size-7 rounded-full border-2 shadow-md text-xs font-bold" style="background-color:${color};border-color:${tokenColor('card')};color:${tokenColor('primary-foreground')}">${letter}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })
}
const pointAIcon = computed(() => createPointIcon('A', tokenColor('info')))
const pointBIcon = computed(() => createPointIcon('B', tokenColor('destructive')))

/** Measurement marker positions, read directly from the shared measurement state */
const measurePointA = computed(() => {
  const p = measureA.value
  return p ? [p.lat, p.lng] as [number, number] : null
})
const measurePointB = computed(() => {
  const p = measureB.value
  return p ? [p.lat, p.lng] as [number, number] : null
})
const measureLine = computed(() => {
  if (!measurePointA.value || !measurePointB.value) return null
  return [measurePointA.value, measurePointB.value]
})

/** Permanent distance label at the midpoint of the A-B line (same format as the panel) */
const measureMidpoint = computed(() => {
  const a = measurePointA.value
  const b = measurePointB.value
  if (!a || !b) return null
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as [number, number]
})
function createDistanceLabelIcon(text: string): L.DivIcon {
  return L.divIcon({
    className: 'measurement-distance-label',
    html: `<span class="shadow-sm" style="display:inline-block;white-space:nowrap;transform:translate(-50%,-50%);padding:2px 6px;border-radius:6px;border:1px solid ${tokenColor('info')};background:${tokenColor('card')};color:${tokenColor('card-foreground')};font-size:12px;font-weight:600">${text}</span>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  })
}
const measureDistanceLabelIcon = computed(() =>
  distanceM.value == null ? null : createDistanceLabelIcon(formatDistance(distanceM.value)),
)
const measureLineOptions = computed(() => ({ color: tokenColor('info'), weight: 2, dashArray: '8, 6', opacity: 0.8 }))
/* Remount the label marker whenever its text or position changes (icon/latLng updates are not relied on) */
const measureDistanceLabelKey = computed(() =>
  measureMidpoint.value && distanceM.value != null
    ? `${formatDistance(distanceM.value)}|${measureMidpoint.value.join(',')}|${themeStore.effectiveTheme}`
    : '',
)

/** Ölçüm markerına tıklanınca o konumda popup aç */
function openPopupAtMeasurePoint(latlng: [number, number]) {
  const [lat, lng] = latlng
  const locator = nativeWGS84ToMaidenhead({ lat, lng }, 10)
  selectedLatLng.value = [lat, lng]
  selectedLocator.value = locator
  locatorSearchQuery.value = locator
  locatorSetByClick.value = true
  router.replace({ name: 'map', query: { locator } })
}

function handleSearchGoTo(lat: number, lng: number, _label: string) {
  center.value = [lat, lng]
  zoom.value = 14
  const locator = nativeWGS84ToMaidenhead({ lat, lng }, 10)
  selectedLatLng.value = [lat, lng]
  selectedLocator.value = locator
  locatorSearchQuery.value = locator
  locatorSetByClick.value = true
  router.replace({ name: 'map', query: { locator } })
  nextTick(() => mapRef.value?.setView(center.value, zoom.value))
  // Close mobile sheet after navigation
  mobileSheetOpen.value = false
}

/** Popup'taki ölçüm butonu: A noktasını set et, ölçüm tabını aç, B seçim modunu başlat, popup kapat.
 *  Mobilde sheet açılmaz; harita üstündeki seçim banner'ı gösterilir. */
function startMeasureFromPopup() {
  const ll = selectedLatLng.value
  if (!ll) return
  const lat = ll[0]
  const lng = ll[1]
  const label = popupAddressDisplay.value || `${lat.toFixed(5)}, ${lng.toFixed(5)}`

  clearSelection()

  setMeasurePoint('A', lat, lng, label)
  panelTab.value = 'measure'
  startSelecting('B', 'popup')

  if (!isMobileViewport()) {
    desktopPanelOpen.value = true
  }
}

const channelsWithLocation = ref<CommunicationChannel[]>([])
async function fetchChannelsWithLocation() {
  try {
    const res = await api.get<{ data: CommunicationChannel[]; total: number }>(
      '/communication-channel?hasLocation=true&pageNumber=1&pageSize=500'
    )
    const list = res.data ?? []
    channelsWithLocation.value = list.filter(
      (c) =>
        c.latitude != null &&
        c.longitude != null &&
        Number.isFinite(Number(c.latitude)) &&
        Number.isFinite(Number(c.longitude))
    )
  } catch {
    channelsWithLocation.value = []
  }
}

function channelMarkerIcon(channel: CommunicationChannel): L.DivIcon {
  return channel.type === 'aprs' ? aprsIcon.value : repeaterIcon.value
}

const escapeHtml = (s: string) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function buildChannelPopupHtml(ch: CommunicationChannel): string {
  const name = escapeHtml(
    ch.stationCallSign ||
    ch.description?.trim() ||
    ch.location?.trim() ||
    formatCommunicationChannelLabel({ communicationChannel: ch }) ||
    t('communicationChannels.types.' + ch.type)
  )
  const typeName = escapeHtml(channelTypeName(ch))
  const location = ch.location ? `<span class="block mt-0.5">${escapeHtml(ch.location)}</span>` : ''
  return `<div class="channel-popup min-w-[16rem] max-w-[20rem] rounded-md border bg-background py-2 px-3 shadow-md">
    <div class="font-medium text-sm mb-1">${name}</div>
    <div class="text-xs text-muted-foreground">${typeName}${location}</div>
    ${usageHtml(ch)}
  </div>`
}

function channelTypeName(ch: CommunicationChannel): string {
  if (ch.type === 'aprs') {
    const roles = [ch.aprsIsIgate ? 'IGate' : null, ch.aprsIsDigipeater ? 'Digipeater' : null].filter(Boolean)
    if (roles.length) return `APRS ${roles.join(' + ')}`
  }
  return t('communicationChannels.types.' + ch.type)
}

function usageHtml(ch: CommunicationChannel): string {
  const sections = buildUsageBlock(ch, t)
  if (!sections.length) return ''
  const body = sections.map((section) => {
    const heading = section.heading ? `<div class="font-medium">${escapeHtml(section.heading)}</div>` : ''
    const text = section.text ? `<div>${escapeHtml(section.text)}</div>` : ''
    const list = section.rows
      .map((row) => `<div><span class="text-muted-foreground">${escapeHtml(row.label)}:</span> ${escapeHtml(row.value)}</div>`)
      .join('')
    return `<div class="space-y-0.5">${heading}${text}${list}</div>`
  }).join('')
  const square = ch.type === 'aprs' ? lastHeardSquare.value : null
  const link = square
    ? `<a class="block font-medium underline underline-offset-4" data-locator="${escapeHtml(square)}" href="${escapeHtml(router.resolve({ name: 'map', query: { locator: square } }).href)}">${escapeHtml(t('communicationChannels.usage.lastPosition'))}</a>`
    : ''
  return `<hr class="my-2" /><div class="space-y-2 text-xs leading-snug">${body}${link}</div>`
}

/** The popup is plain HTML, so its link is routed here to avoid a full page load. */
function bindPopupLink(popup: L.Popup) {
  const anchor = popup.getElement()?.querySelector<HTMLAnchorElement>('a[data-locator]')
  if (!anchor) return
  anchor.onclick = (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    void router.push({ name: 'map', query: { locator: anchor.dataset.locator } })
  }
}

const channelMarkers = new Map<L.Marker, CommunicationChannel>()

// Theme change: recolor the existing markers without rebuilding the cluster.
watch([repeaterIcon, aprsIcon], () => {
  for (const [marker, ch] of channelMarkers) marker.setIcon(channelMarkerIcon(ch))
})

function updateChannelCluster() {
  const map = mapRef.value
  if (!map) return
  if (channelClusterGroup) {
    map.removeLayer(channelClusterGroup)
    channelClusterGroup = null
  }
  channelMarkers.clear()
  if (!channelsWithLocation.value.length) return
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- leaflet.markercluster extends L at runtime
  const markerClusterGroupFn = (L as any).markerClusterGroup
  if (!markerClusterGroupFn) return
  const group = markerClusterGroupFn({
    chunkedLoading: true,
    maxClusterRadius: 55,
    iconCreateFunction: createClusterIcon,
    spiderfyOnMaxZoom: true,
    showCoverageOnHover: false,
    disableClusteringAtZoom: 14,
  })
  for (const ch of channelsWithLocation.value) {
    const lat = Number(ch.latitude)
    const lng = Number(ch.longitude)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
    const marker = L.marker([lat, lng], { icon: channelMarkerIcon(ch) })
    // Built on each open, so late APRS data and locale changes are picked up.
    marker.bindPopup(() => buildChannelPopupHtml(ch), { closeButton: true })
    marker.on('popupopen', (event) => bindPopupLink(event.popup))
    group.addLayer(marker)
    channelMarkers.set(marker, ch)
  }
  group.addTo(map)
  channelClusterGroup = group
}

/** Rakım API'den async gelir; popup zaten açık, cevap gelince güncellenir. */
async function fetchElevation(lat: number, lng: number) {
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    elevationLoading.value = false
    return
  }
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`
  try {
    const data = await api.get<{ elevation: number | null }>(
      `/qth/elevation?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
    )
    const m = data?.elevation
    if (typeof m === 'number' && Number.isFinite(m)) {
      elevationMeters.value = m
      elevationCache.set(key, m)
    } else {
      elevationMeters.value = null
    }
  } catch {
    elevationMeters.value = null
  } finally {
    elevationLoading.value = false
  }
}

const popupElevationDisplay = computed(() => {
  const m = elevationMeters.value
  if (m == null) return ''
  const ft = Math.round(m * 3.28084)
  return `${number(m)} m / ${number(ft)} ft`
})

async function fetchAddress(lat: number, lng: number) {
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`
  const cached = addressCache.get(key)
  if (cached) {
    addressPlace.value = cached
    return
  }
  addressLoading.value = true
  addressPlace.value = null
  try {
    const result = await resolvePlace(lat, lng)
    if (result.status !== 'ok' || !(result.place.country || result.place.city || result.place.district)) {
      addressPlace.value = null
      return
    }
    const place = {
      country: result.place.country ?? '',
      province: result.place.city ?? '',
      district: result.place.district ?? '',
      displayName: result.place.displayName ?? undefined,
    }
    addressPlace.value = place
    addressCache.set(key, place)
  } finally {
    addressLoading.value = false
  }
}

const popupAddressDisplay = computed(() => {
  const p = addressPlace.value
  if (!p) return ''
  const parts = [p.district, p.province, p.country].filter(Boolean)
  return parts.join(', ')
})

/** Tek kaynak: URL. 2/4/6/8/10 karakter locator'ı parseLocatorForMap ile normalize edip kullanır. */
function syncFromUrl() {
  const loc =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('locator')?.trim()?.toUpperCase() ?? null
      : null

  const parsed = loc ? parseLocatorForMap(loc) : null
  if (parsed) {
    const [a, b] = parsed.bounds
    center.value = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    zoom.value = getZoomForLocatorLength(parsed.forConversion.length as 2 | 4 | 6 | 8 | 10)
    selectedLocator.value = parsed.display
    selectedLatLng.value = [parsed.wgs84.lat, parsed.wgs84.lng]
    locatorSearchQuery.value = parsed.display
    nextTick(() => mapRef.value?.setView(center.value, zoom.value))
    return
  }

  center.value = TURKEY_CENTER
  zoom.value = TURKEY_ZOOM
  selectedLocator.value = null
  selectedLatLng.value = null
  locatorSearchQuery.value = ''
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        center.value = [pos.coords.latitude, pos.coords.longitude]
        zoom.value = 15
      },
      () => {}
    )
  }
}

function onMapReady(map: LeafletMap) {
  mapRef.value = map
  map.setView(center.value, zoom.value)
  nextTick(updateChannelCluster)

  // Popup: marker gecikmeli mount olabilir; birkaç kez dene
  if (selectedLatLng.value) {
    openPopupIfReady()
    setTimeout(openPopupIfReady, 200)
    setTimeout(openPopupIfReady, 600)
  }

  map.on('mousemove', (e: { latlng: { lat: number; lng: number } }) => {
    mouseMapLatLng.value = [e.latlng.lat, e.latlng.lng]
  })
  map.on('mouseout', () => {
    mouseMapLatLng.value = null
  })
  map.on('click', (e: { latlng: { lat: number; lng: number } }) => {
    const { lat, lng } = e.latlng
    // Measurement point selection mode: the click sets A or B and nothing else
    if (selectingPoint.value) {
      pickMeasurePoint(lat, lng, '')
      return
    }
    const locator = nativeWGS84ToMaidenhead({ lat, lng }, 10)
    selectedLatLng.value = [lat, lng]
    selectedLocator.value = locator
    locatorSearchQuery.value = locator
    locatorSetByClick.value = true
    router.replace({ name: 'map', query: { locator } })
  })
  map.on('moveend', () => setStoredMapLayer(mapBaseLayer.value))
  map.on('zoomend', () => setStoredMapLayer(mapBaseLayer.value))
}

/** Popup kapatıldığında pin, query string ve search box temizle. Replace'ı nextTick ile yapıyoruz ki geri giderken unmount sırasında tetiklenen popupclose replace yapıp tekrar /map'e çekmesin. */
function clearSelection() {
  selectedLatLng.value = null
  selectedLocator.value = null
  locatorSearchQuery.value = ''
  nextTick(() => {
    if (route.name === 'map') {
      router.replace({ name: 'map', query: {} })
    }
  })
}

/** A/B seçim modunda haritaya tıklanınca nokta set edilir. Panelden başlatıldıysa mobilde sheet ölçüm tabında geri açılır. */
function pickMeasurePoint(lat: number, lng: number, label: string) {
  const which = selectingPoint.value
  if (!which) return
  const origin = selectionOrigin.value
  setMeasurePoint(which, lat, lng, label)
  if (measureA.value && measureB.value) {
    // A-B complete: show the result on the measure tab, whatever started the pick
    panelTab.value = 'measure'
    if (isMobileViewport()) {
      mobileSheetOpen.value = true
    } else {
      desktopPanelOpen.value = true
    }
  } else if (origin === 'panel' && isMobileViewport()) {
    panelTab.value = 'measure'
    mobileSheetOpen.value = true
  }
}

function onMeasureSelectionKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && selectingPoint.value) cancelSelecting()
}

function goBack() {
  if (window.history.length > 1) {
    router.back()
  } else {
    router.push('/dashboard')
  }
}

/** Search box'tan girilen QTH ile haritaya git; zoom değişmez, sadece merkez ve pin. */
function goToLocatorFromSearch(raw: string) {
  const s = raw.trim().toUpperCase()
  if (s.length < LOCATOR_SEARCH_MIN_LEN || s.length > LOCATOR_SEARCH_MAX_LEN) return
  const parsed = parseLocatorForMap(s)
  if (!parsed) return
  const [a, b] = parsed.bounds
  center.value = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  selectedLocator.value = parsed.display
  selectedLatLng.value = [parsed.wgs84.lat, parsed.wgs84.lng]
  router.replace({ name: 'map', query: { locator: parsed.display } })
  nextTick(() => mapRef.value?.setView(center.value, zoom.value))
}

/** Marker haritaya eklendiği anda popup aç; popup kapanınca pin ve query temizle. */
function onMarkerAdd(e: { target: { openPopup?: () => void; on?: (ev: string, fn: () => void) => void; getPopup?: () => { options?: Record<string, unknown> } } }) {
  nextTick(() => {
    e.target.openPopup?.()
    // İlk açılıştan sonra autoPan kapat ki async içerik güncellenince harita titresin
    setTimeout(() => {
      const popup = e.target.getPopup?.()
      if (popup?.options) popup.options.autoPan = false
    }, 300)
  })
  e.target.on?.('popupclose', clearSelection)
}

function copyLocator() {
  if (!selectedLocator.value) return
  navigator.clipboard?.writeText(selectedLocator.value)
  toast.success(t('map.locatorCopied'))
}

const mapUrl = computed(() =>
  selectedLocator.value ? getMapLocatorUrl(selectedLocator.value) : ''
)

const popupDMS = computed(() => {
  const ll = selectedLatLng.value
  return ll ? formatLatLngDMS(ll[0], ll[1]) : ''
})

const popupUtcOffset = computed(() => {
  const ll = selectedLatLng.value
  return ll ? approximateUtcOffsetFromLng(ll[1]) : ''
})

const popupDecimalDisplay = computed(() => {
  const ll = selectedLatLng.value
  return ll ? `${ll[0].toFixed(5)}, ${ll[1].toFixed(5)}` : ''
})

const mousePositionDisplay = computed(() => {
  const ll = mouseMapLatLng.value
  if (!ll) return null
  const latLng = `${ll[0].toFixed(5)}, ${ll[1].toFixed(5)}`
  const qth = WGS84ToMaidenhead({ lat: ll[0], lng: ll[1] })
  return { latLng, qth }
})

function copyDecimal() {
  const text = popupDecimalDisplay.value
  if (!text) return
  navigator.clipboard?.writeText(text)
  toast.success(t('map.decimalCopied'))
}

function copyDMS() {
  const text = popupDMS.value
  if (!text) return
  navigator.clipboard?.writeText(text)
  toast.success(t('map.dmsCopied'))
}

function toggleCoordMode() {
  coordModeDMS.value = !coordModeDMS.value
}

function copyActiveCoord() {
  if (coordModeDMS.value) {
    copyDMS()
  } else {
    copyDecimal()
  }
}

function shareMapLink() {
  if (!mapUrl.value) return
  const fullUrl = typeof window !== 'undefined' ? `${window.location.origin}${mapUrl.value}` : mapUrl.value
  navigator.clipboard?.writeText(fullUrl)
  toast.success(t('map.mapLinkCopied'))
}

// İlk render ÖNCE URL'den state al ki LMap/LMarker doğru değerle oluşsun; mount sonrası tekrar (fallback)
syncFromUrl()
onMounted(() => {
  setTimeout(syncFromUrl, 0)
  fetchChannelsWithLocation().then(() => nextTick(updateChannelCluster))
})

// Geri/ileri veya harita tıklayınca URL değişir; state'i güncelle (parseLocatorForMap ile 2/4/6/8 destek)
watch(
  () => route.query.locator,
  (loc) => {
    const s = (loc as string)?.trim()?.toUpperCase()
    if (!s) return
    if (locatorSetByClick.value) {
      locatorSetByClick.value = false
      selectedLocator.value = s
      return
    }
    const parsed = parseLocatorForMap(s)
    if (!parsed) return
    const [a, b] = parsed.bounds
    center.value = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    selectedLocator.value = parsed.display
    selectedLatLng.value = [parsed.wgs84.lat, parsed.wgs84.lng]
    nextTick(() => mapRef.value?.setView(center.value, zoom.value))
  },
  { immediate: false }
)

// Search box: en az 2 karakter girilince debounce ile QTH araması yap.
// Yalnızca kullanıcının yazması bu fonksiyonu çağırır; harita tıklaması / arama sonucu gibi
// programatik güncellemeler locatorSearchQuery'yi değiştirir ama arama tetiklemez (M6).
function onLocatorInput(raw: string | number) {
  const val = String(raw ?? '')
  locatorSearchQuery.value = val
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
  const s = val.trim().toUpperCase()
  if (s === '' && (selectedLatLng.value || selectedLocator.value)) {
    clearSelection()
    return
  }
  if (s.length >= LOCATOR_SEARCH_MIN_LEN && s.length <= LOCATOR_SEARCH_MAX_LEN) {
    searchDebounceTimer = setTimeout(() => {
      goToLocatorFromSearch(val)
      searchDebounceTimer = null
    }, SEARCH_DEBOUNCE_MS)
  }
}

// Dil değişince kanal popup'ları yeniden üretilsin (popup HTML'i locale'e bağlı)
watch(locale, () => nextTick(updateChannelCluster))

onMounted(() => window.addEventListener('keydown', onMeasureSelectionKeydown))
onUnmounted(() => {
  window.removeEventListener('keydown', onMeasureSelectionKeydown)
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
  // Ölçüm durumu yalnızca bu sayfadan çıkınca temizlenir
  resetMeasurement()
})

// Popup aç: tıklanınca veya query string ile açıldığında. Marker bazen henüz mount olmamış olur (query ile açılış),
// bu yüzden hem hemen hem de marker hazır olduktan sonra tekrar deniyoruz.
function openPopupIfReady() {
  if (!selectedLatLng.value) return
  const marker = markerRef.value?.leafletObject
  if (marker?.openPopup) marker.openPopup()
}

watch(selectedLatLng, (latlng) => {
  if (!latlng) return
  nextTick(openPopupIfReady)
})
watch(() => markerRef.value?.leafletObject, (obj) => {
  if (obj && selectedLatLng.value) nextTick(() => obj.openPopup?.())
}, { immediate: true })

// Rakım: cache varsa hemen göster, yoksa API'den async al. immediate: true ile querystring ile açıldığında da tetiklenir.
watch(selectedLatLng, (latlng) => {
  if (!latlng) {
    elevationMeters.value = null
    return
  }
  const [lat, lng] = latlng
  const key = `${Number(lat).toFixed(4)},${Number(lng).toFixed(4)}`
  const cached = elevationCache.get(key)
  if (cached != null) {
    elevationMeters.value = cached
    return
  }
  elevationMeters.value = null
  elevationLoading.value = true
  fetchElevation(lat, lng)
}, { immediate: true })

// Adres: cache varsa hemen göster, yoksa async al. immediate: true ile querystring ile açıldığında da tetiklenir.
watch(selectedLatLng, (latlng) => {
  addressExpanded.value = false
  if (!latlng) {
    addressPlace.value = null
    return
  }
  const [lat, lng] = latlng
  const key = `${Number(lat).toFixed(4)},${Number(lng).toFixed(4)}`
  const cached = addressCache.get(key)
  if (cached) {
    addressPlace.value = cached
    return
  }
  fetchAddress(lat, lng)
}, { immediate: true })
</script>

<template>
  <component :is="isSignedIn ? AppLayout : 'div'" v-bind="shellProps">
    <div :class="isSignedIn ? 'absolute inset-0 isolate flex flex-col' : 'contents'">
    <div
      v-if="!isSignedIn"
      class="absolute top-0 left-0 right-0 z-[1000] flex items-center justify-between gap-2 p-3 safe-area-inset"
    >
      <Button
        variant="outline"
        size="sm"
        class="shrink-0"
        @click="goBack"
      >
        <ArrowLeft class="size-4" aria-hidden="true" />
        {{ t('common.back') }}
      </Button>
      <span class="text-sm font-medium text-muted-foreground truncate">
        {{ t('map.title') }}
      </span>
      <div class="flex shrink-0 items-center gap-1">
        <IconButton
          :label="mapBaseLayerLabel"
          @click="cycleMapBaseLayer"
        >
          <Layers class="size-4" aria-hidden="true" />
        </IconButton>
      </div>
    </div>

    <div :class="['flex-1 min-h-0 relative flex', !isSignedIn && 'pt-14']">
      <!-- Desktop sidebar (lg+) -->
      <Transition
        enter-active-class="transition-all duration-300 ease-out"
        enter-from-class="-translate-x-full opacity-0"
        enter-to-class="translate-x-0 opacity-100"
        leave-active-class="transition-all duration-200 ease-in"
        leave-from-class="translate-x-0 opacity-100"
        leave-to-class="-translate-x-full opacity-0"
      >
        <aside
          v-if="desktopPanelOpen"
          class="hidden lg:flex flex-col w-80 shrink-0 border-r bg-background z-[500] relative"
        >
          <div class="absolute top-2 right-2 z-10">
            <IconButton :label="t('common.close')" @click="desktopPanelOpen = false">
              <X class="size-4" />
            </IconButton>
          </div>
          <MapSearchPanel
            :visible="desktopPanelOpen"
            @go-to="handleSearchGoTo"
          />
        </aside>
      </Transition>

      <div
        ref="mapAreaRef"
        :class="[
          'flex-1 min-h-0 relative',
          isSignedIn && 'max-lg:[&_.leaflet-bottom]:bottom-[calc(6rem+env(safe-area-inset-bottom,0px))]',
        ]"
      >
      <!-- Open button (only when sidebar/sheet is closed) -->
      <IconButton
        v-if="!desktopPanelOpen && !mobileSheetOpen"
        :label="t('mapSearch.openSearch')"
        :class="[
          'absolute top-3 left-3 z-[500]',
          isSignedIn ? 'trac-glass max-lg:hidden' : 'bg-background/90 border shadow-md',
        ]"
        @click="openSearchPanel"
      >
        <Search class="size-4" />
      </IconButton>
      <IconButton
        v-if="isSignedIn"
        :label="mapBaseLayerLabel"
        class="trac-glass absolute top-3 right-3 z-[500] max-lg:hidden"
        @click="cycleMapBaseLayer"
      >
        <Layers class="size-4" aria-hidden="true" />
      </IconButton>
      <!-- A/B nokta seçim banner'ı (haritanın üstünde, header'ın altında) -->
      <div
        v-if="selectingPoint"
        :class="[
          'absolute left-1/2 -translate-x-1/2 z-[900] px-2 pointer-events-none',
          isSignedIn ? 'top-2 max-lg:top-[calc(4.25rem+env(safe-area-inset-top,0px))]' : 'top-2',
        ]"
      >
        <MapSelectionBanner
          :point="selectingPoint"
          @pick="pickMeasurePoint"
          @cancel="cancelSelecting"
        />
      </div>
      <!-- Alt orta: QTH bilgisi (fare üzerindeyken) + search box. Signed in on narrow: search and layer button at the top. -->
      <div
        :class="[
          'absolute z-[500] flex items-center gap-2',
          isSignedIn
            ? 'max-lg:inset-x-3 max-lg:top-[calc(0.75rem+env(safe-area-inset-top,0px))] lg:left-1/2 lg:-translate-x-1/2 lg:bottom-4 lg:px-2'
            : 'left-1/2 -translate-x-1/2 bottom-4 px-2',
        ]"
      >
        <div
          v-if="mousePositionDisplay"
          :class="[
            'hidden shrink-0 px-3 py-1.5 rounded-md pointer-events-none',
            isSignedIn ? 'lg:block trac-glass' : 'md:block bg-background/90 border shadow-md',
          ]"
          aria-live="polite"
        >
          <span class="text-xs text-muted-foreground font-mono tabular-nums whitespace-nowrap">
            {{ mousePositionDisplay.latLng }}
            <span class="mx-1.5 text-border">·</span>
            {{ mousePositionDisplay.qth }}
          </span>
        </div>
        <div
          :class="[
            'relative w-full',
            isSignedIn ? 'trac-glass max-lg:h-12 max-lg:flex max-lg:items-center rounded-full lg:max-w-xs' : 'max-w-xs',
          ]"
        >
          <!-- Signed in on narrow, the leading icon opens the search and measure sheet -->
          <IconButton
            v-if="isSignedIn"
            :label="t('mapSearch.openSearch')"
            class="absolute left-1.5 top-1/2 -translate-y-1/2 rounded-full lg:hidden"
            @click="openSearchPanel"
          >
            <Search class="size-4" aria-hidden="true" />
          </IconButton>
          <Search
            :class="[
              'pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground',
              isSignedIn && 'max-lg:hidden',
            ]"
            aria-hidden="true"
          />
          <Input
            :model-value="locatorSearchQuery"
            type="text"
            @update:model-value="onLocatorInput"
            :placeholder="t('map.searchPlaceholder')"
            :maxlength="LOCATOR_SEARCH_MAX_LEN"
            :class="[
              'w-full font-mono text-sm placeholder:text-muted-foreground/50',
              isSignedIn
                ? 'rounded-full border-0 bg-transparent dark:bg-transparent shadow-none pl-9 max-lg:h-full max-lg:pl-12'
                : 'pl-9 bg-background/90 border shadow-md',
              locatorSearchQuery ? 'pr-9' : ''
            ]"
            :aria-label="t('map.searchPlaceholder')"
          />
          <IconButton
            v-if="locatorSearchQuery"
            :label="t('common.clear')"
            size="icon-xs"
            class="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground"
            @click="clearSelection"
          >
            <X class="size-4" aria-hidden="true" />
          </IconButton>
        </div>
        <IconButton
          v-if="isSignedIn"
          :label="mapBaseLayerLabel"
          class="trac-glass size-12 shrink-0 rounded-full lg:hidden"
          @click="cycleMapBaseLayer"
        >
          <Layers class="size-4" aria-hidden="true" />
        </IconButton>
      </div>

      <LMap
        :use-global-leaflet="true"
        :center="center"
        :zoom="zoom"
        class="size-full"
        :options="{ zoomControl: false, attributionControl: false }"
        @update:zoom="(z) => (zoom = z)"
        @ready="onMapReady"
      >
        <LTileLayer
          :url="tileLayerUrl"
        />
        <LTileLayer
          v-if="mapBaseLayer === 'satellite'"
          :url="satelliteLabelsUrl"
          :z-index="650"
        />
        <!-- İletişim kanalları: programmatic cluster layer ile ekleniyor (onMapReady + updateChannelCluster) -->
        <LMarker
          v-if="selectedLatLng"
          ref="markerRef"
          :lat-lng="selectedLatLng"
          :icon="(selectionMarkerIcon as any)"
          @add="onMarkerAdd"
        >
          <LPopup :options="{ closeButton: false, autoPan: true, autoPanPadding: [40, 40], className: 'compact-popup' }">
            <!-- Desktop popup -->
            <div class="hidden md:block w-[15rem] rounded-md border bg-background py-1.5 px-2.5 shadow-md">
              <!-- QTH locator + copy -->
              <div class="flex items-center gap-1.5">
                <Crosshair class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span class="font-mono text-xs font-medium min-w-0 flex-1 truncate">{{ selectedLocator }}</span>
                <IconButton :label="t('map.copyLocatorA11y')" size="icon-xs" @click="copyLocator">
                  <Copy class="size-3.5" aria-hidden="true" />
                </IconButton>
              </div>
              <!-- Adres -->
              <div class="flex items-center gap-1.5 mt-1 text-2xs leading-tight">
                <Globe class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <Skeleton v-if="addressLoading" class="h-4 w-32" />
                <span v-else-if="popupAddressDisplay" class="font-medium min-w-0 flex-1 truncate" :title="addressPlace?.displayName">{{ popupAddressDisplay }}</span>
                <span v-else class="text-muted-foreground">—</span>
              </div>
              <!-- Koordinat (tıkla → decimal/DMS geçişi) + kopyala -->
              <div class="flex items-center gap-1.5 mt-1 cursor-pointer" @click="toggleCoordMode">
                <MapPin v-if="!coordModeDMS" class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <Compass v-else class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span class="text-xs font-medium tabular-nums min-w-0 flex-1 truncate">{{ coordModeDMS ? popupDMS : popupDecimalDisplay }}</span>
                <IconButton :label="t('map.copyCoordA11y')" size="icon-xs" @click.stop="copyActiveCoord">
                  <Copy class="size-3.5" aria-hidden="true" />
                </IconButton>
              </div>
              <!-- Timezone + Yükseklik aynı satır -->
              <div class="flex items-center gap-3 mt-1 text-2xs leading-tight">
                <div v-if="popupUtcOffset" class="flex items-center gap-1">
                  <Clock class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span class="font-medium">{{ popupUtcOffset }}</span>
                </div>
                <div class="flex items-center gap-1">
                  <Mountain class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span v-if="elevationLoading" class="text-muted-foreground">…</span>
                  <span v-else-if="popupElevationDisplay" class="font-medium tabular-nums">{{ popupElevationDisplay }}</span>
                  <span v-else class="text-muted-foreground">—</span>
                </div>
              </div>
              <Separator class="my-1.5" />
              <!-- Aksiyon butonları -->
              <div class="flex justify-between items-center">
                <div class="flex items-center gap-1">
                  <IconButton :label="t('map.measureFromHere')" size="icon-xs" @click="startMeasureFromPopup">
                    <Ruler class="size-3.5" aria-hidden="true" />
                  </IconButton>
                  <IconButton :label="t('map.shareMapA11y')" size="icon-xs" @click="shareMapLink">
                    <Share2 class="size-3.5" aria-hidden="true" />
                  </IconButton>
                </div>
                <IconButton :label="t('common.close')" size="icon-xs" @click="clearSelection">
                  <X class="size-3.5" aria-hidden="true" />
                </IconButton>
              </div>
            </div>
            <!-- Mobile popup -->
            <div class="md:hidden w-[13rem] rounded-md border bg-background py-1.5 px-2 shadow-md">
              <!-- QTH locator -->
              <div class="flex items-center gap-1.5">
                <Crosshair class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span class="font-mono text-2xs font-medium min-w-0 flex-1 truncate">{{ selectedLocator }}</span>
              </div>
              <!-- Adres -->
              <div v-if="popupAddressDisplay" class="flex items-center gap-1.5 mt-0.5">
                <Globe class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span class="text-2xs text-muted-foreground min-w-0 flex-1 truncate">{{ popupAddressDisplay }}</span>
              </div>
              <!-- Koordinat (tıkla → geçiş) -->
              <div class="flex items-center gap-1.5 mt-0.5 cursor-pointer" @click="toggleCoordMode">
                <MapPin v-if="!coordModeDMS" class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <Compass v-else class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span class="text-2xs font-mono tabular-nums min-w-0 flex-1 truncate">{{ coordModeDMS ? popupDMS : popupDecimalDisplay }}</span>
              </div>
              <!-- Timezone + Yükseklik aynı satır -->
              <div class="flex items-center gap-2 mt-0.5 text-3xs leading-tight">
                <div v-if="popupUtcOffset" class="flex items-center gap-0.5">
                  <Clock class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span class="font-medium">{{ popupUtcOffset }}</span>
                </div>
                <div class="flex items-center gap-0.5">
                  <Mountain class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span v-if="elevationLoading" class="text-muted-foreground">…</span>
                  <span v-else-if="popupElevationDisplay" class="font-medium tabular-nums">{{ popupElevationDisplay }}</span>
                  <span v-else class="text-muted-foreground">—</span>
                </div>
              </div>
              <Separator class="my-1" />
              <!-- Aksiyon butonları -->
              <div class="flex justify-between items-center">
                <div class="flex items-center gap-0.5">
                  <IconButton :label="t('map.measureFromHere')" size="icon-xs" @click="startMeasureFromPopup">
                    <Ruler class="size-3.5" aria-hidden="true" />
                  </IconButton>
                  <IconButton :label="t('map.copyLocatorA11y')" size="icon-xs" @click="copyLocator">
                    <Copy class="size-3.5" aria-hidden="true" />
                  </IconButton>
                  <IconButton :label="t('map.shareMapA11y')" size="icon-xs" @click="shareMapLink">
                    <Share2 class="size-3.5" aria-hidden="true" />
                  </IconButton>
                </div>
                <IconButton :label="t('common.close')" size="icon-xs" @click="clearSelection">
                  <X class="size-3.5" aria-hidden="true" />
                </IconButton>
              </div>
            </div>
          </LPopup>
        </LMarker>
        <!-- Measurement markers A/B -->
        <LMarker v-if="measurePointA" :lat-lng="measurePointA" :icon="(pointAIcon as any)" @click="openPopupAtMeasurePoint(measurePointA!)" />
        <LMarker v-if="measurePointB" :lat-lng="measurePointB" :icon="(pointBIcon as any)" @click="openPopupAtMeasurePoint(measurePointB!)" />
        <!-- Measurement line between A and B -->
        <LPolyline
          v-if="measureLine"
          :lat-lngs="measureLine"
          :options="measureLineOptions"
        />
        <LMarker
          v-if="measureMidpoint && measureDistanceLabelIcon"
          :key="measureDistanceLabelKey"
          :lat-lng="measureMidpoint"
          :icon="(measureDistanceLabelIcon as any)"
          :options="{ interactive: false, keyboard: false }"
        />
        <MapCredit
          :tile-url="tileLayerUrl"
          :labels-url="mapBaseLayer === 'satellite' ? satelliteLabelsUrl : undefined"
        />
      </LMap>
      </div><!-- /map inner -->



      <!-- Mobile Sheet -->
      <DetailSheet
        v-model:open="mobileSheetOpen"
        :title="t('mapSearch.openSearch')"
        side="bottom"
        flush
        body-class="flex flex-col overflow-hidden"
      >
        <MapSearchPanel
          :visible="mobileSheetOpen"
          @go-to="handleSearchGoTo"
          @close="mobileSheetOpen = false"
        />
      </DetailSheet>
    </div>

    <AppFooter v-if="!isSignedIn" class="bg-background/95 safe-area-inset px-4 py-3" />
    </div>
  </component>
</template>

<style>
/* Tıklanan noktada pin yok; sadece popup. Marker görünmez. */
.selection-marker-invisible {
  background: none !important;
  border: none !important;
}

/* Leaflet popup chrome: minimal */
.compact-popup .leaflet-popup-content-wrapper {
  padding: 0 !important;
  border-radius: 0.375rem !important;
  background: transparent !important;
  box-shadow: none !important;
}
.compact-popup .leaflet-popup-content {
  margin: 0 !important;
  min-width: 0 !important;
}
.compact-popup .leaflet-popup-tip-container {
  margin-top: -1px;
}

/* Popup ve ok her zaman opak */
.compact-popup .leaflet-popup-tip {
  background: var(--background) !important;
  border: 1px solid var(--border) !important;
  box-shadow: none !important;
}
</style>
