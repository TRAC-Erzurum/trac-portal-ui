<script setup lang="ts">
import type { ApiError } from '@/lib/api'
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  Award,
  FileSpreadsheet,
  FileUp,
  Image,
  Plus,
  Printer,
  Share2,
  Users,
} from 'lucide-vue-next'
import L from 'leaflet'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'
import { LMap, LTileLayer } from '@vue-leaflet/vue-leaflet'
import 'leaflet/dist/leaflet.css'
import AppLayout from '@/components/layout/AppLayout.vue'
import { api, API_BASE, loadFailureState, type LoadState } from '@/lib/api'
import { getFilenameFromContentDisposition } from '@/lib/content-disposition'
import { useAuthStore } from '@/stores/auth'
import { useThemeStore } from '@/stores/theme'
import { withCartoApiKey } from '@/lib/carto'
import { toast } from 'vue-sonner'
import { useConfirm, useFormat, type PageTab } from '@/composables'
import { createReusableTemplate } from '@vueuse/core'
import { istanbulDay } from '@/lib/istanbul-day'
import { translateError } from '@/i18n'
import { getReportFontFaceStyles, loadReportFonts } from '@/lib/reportExportStyles'
import { captureNetReportCanvas } from '@/lib/netReport/capture'
import { computeNetReportModel } from '@/lib/netReport/model'
import EditAttendeeSheet from '@/components/nets/EditAttendeeSheet.vue'
import EditNetSheet from '@/components/nets/EditNetSheet.vue'
import ShareReportSheet from '@/components/nets/ShareReportSheet.vue'
import NetReportPdf from '@/components/nets/report/NetReportPdf.vue'
import NetReportPng from '@/components/nets/report/NetReportPng.vue'
import NetHeader from '@/components/nets/NetHeader.vue'
import AddAttendeePanel from '@/components/nets/AddAttendeePanel.vue'
import AttendeeList from '@/components/nets/AttendeeList.vue'
import ImportAttendeesSheet from '@/components/nets/ImportAttendeesSheet.vue'
import { ActionMenu, type ActionMenuItem, ConfirmDialog, DetailPageSkeleton, EmptyState, PageTabs, SectionHeader } from '@/components/shared'
import NetSummaryCard from '@/components/nets/NetSummaryCard.vue'
import NetStatsTab from '@/components/nets/NetStatsTab.vue'
import type { NetSummary } from '@/types/stats-pages'
import { Separator } from '@/components/ui/separator'
import { useReportShare } from '@/composables/useReportShare'
import type { Map as LeafletMap } from 'leaflet'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

// Extend Leaflet with MarkerClusterGroup (side effect)
import 'leaflet.markercluster'

const MAP_DEFAULT_CENTER: [number, number] = [20, 0]
const MAP_DEFAULT_ZOOM = 2

interface Operator {
  id: string
  callSign: string
  fullName?: string
  user?: {
    id: string
  }
}

interface Attendee {
  id: string
  callSign: string
  name?: string
  country?: string
  city?: string
  district?: string
  readability?: number
  signalStrength?: number
  createdAt: string
  picture?: string | null
  operatorId?: string
}

interface NetCommunicationChannel {
  id: string
  communicationChannelId?: string
  isSimplexAdHoc?: boolean
  simplexFrequency?: string
  communicationChannel?: {
    id: string
    name: string
    type: string
  }
}

interface Net {
  id: string
  name: string
  startedAt?: string
  scheduledAt?: string
  createdAt?: string
  endedAt?: string
  totalDurationMinutes?: number
  attendeeCount: number
  operator: Operator
  operatorCallSign?: string | null
  callSign?: string | null
  branchId?: string
  branch?: {
    id: string
    name: string
    isHeadquarters?: boolean
    city?: string
  }
  branchCallSign?: {
    id: string
    callSign: string
    isDefault: boolean
  }
  certificateTemplate?: {
    id: string
    name: string
    imagePath?: string
  } | null
  communicationChannels?: NetCommunicationChannel[]
}

interface CertificatePreview {
  templateId: string
  imagePath: string
  elements: unknown[]
}


// Shared by the active view and the completed "Katılımcılar" tab.
const [DefineAttendees, ReuseAttendees] = createReusableTemplate()

const { locale, t } = useI18n()
const { dateTime, longDate, time } = useFormat()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const confirm = useConfirm()

const net = ref<Net | null>(null)
const attendees = ref<Attendee[]>([])
const loadState = ref<LoadState>('loading')
const isLoadingAttendees = ref(false)
const attendeesFailed = ref(false)
// Stays false until the first successful response, so no count or total shows as 0 before it.
const attendeesLoaded = ref(false)
const canDownloadOthersCertificates = ref(false)

const editingAttendee = ref<Attendee | null>(null)
const isEditSheetOpen = ref(false)
const isEditNetSheetOpen = ref(false)

const pdfReportRef = ref<InstanceType<typeof NetReportPdf> | null>(null)
const isPdfLayoutReady = ref(false)
const pngReportRef = ref<InstanceType<typeof NetReportPng> | null>(null)
const exportAttendees = ref<Attendee[]>([])
const isExporting = ref(false)
const pdfReportModel = computed(() => {
  if (!net.value) return null
  return computeNetReportModel({
    id: net.value.id,
    name: net.value.name,
    startedAt: net.value.startedAt,
    endedAt: net.value.endedAt,
    createdAt: net.value.createdAt,
    operator: net.value.operator,
    operatorCallSign: net.value.operatorCallSign,
    callSign: net.value.callSign,
    branch: net.value.branch,
    branchCallSign: net.value.branchCallSign,
    communicationChannels: net.value.communicationChannels,
  }, exportAttendees.value.map(attendee => ({
    id: attendee.id,
    callSign: attendee.callSign,
    name: attendee.name,
    country: attendee.country,
    city: attendee.city,
    district: attendee.district,
    readability: attendee.readability,
    signalStrength: attendee.signalStrength,
    createdAt: attendee.createdAt,
  })), { dateLine: longDate, time }, locale.value, {
    other: t('netReport.other'),
    unspecified: t('netReport.cityNotSpecified'),
    otherDistricts: t('netReport.otherDistricts'),
    noDistrict: t('netReport.noDistrict'),
  })
})
const netHeader = ref<InstanceType<typeof NetHeader> | null>(null)
const { isSharing, shareDialogOpen, shareUrl, shareQrDataUrl, openShareFlow } = useReportShare(
  () => (net.value ? String(route.params.id) : undefined),
  () => isExporting.value,
)
const certificatePreview = ref<CertificatePreview | null>(null)
const isLoadingCertificatePreview = ref(false)
const showAddAttendeeForm = ref(false)
const isImportSheetOpen = ref(false)

const themeStore = useThemeStore()
const mapRef = ref<{ leafletObject: LeafletMap } | null>(null)
const leafletMapInstance = ref<LeafletMap | null>(null)
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- leaflet.markercluster extends L at runtime
let clusterGroupInstance: any = null

interface AttendeePoint {
  attendee: Attendee
  lat: number
  lng: number
}
const attendeePoints = ref<AttendeePoint[]>([])
const mapLoading = ref(false)
/** Geocoding finished without a single point: there is no map to show. */
const geocodeEmpty = ref(false)

const tileLayerUrl = computed(() => {
  const isDark = themeStore.effectiveTheme === 'dark'
  return isDark
    ? withCartoApiKey('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png')
    : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
})
const tileLayerAttribution = computed(() => {
  const isDark = themeStore.effectiveTheme === 'dark'
  return isDark
    ? '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/attributions">CARTO</a>'
    : undefined
})

/** The net's reference day (startedAt, else scheduledAt, else createdAt, else today) as YYYY-MM-DD in Europe/Istanbul. */
const netDate = computed(() =>
  istanbulDay(net.value?.startedAt || net.value?.scheduledAt || net.value?.createdAt || new Date())
)

const netStatus = computed(() => {
  if (net.value?.endedAt && !net.value?.startedAt) return 'cancelled'
  if (net.value?.endedAt) return 'completed'
  if (net.value?.startedAt) return 'active'
  return 'pending'
})
const isCompleted = computed(() => netStatus.value === 'completed')

const attendeesWithCity = computed(() =>
  attendees.value.filter((a) => (a.city ?? '').trim())
)
const showMapSection = computed(
  () => isCompleted.value && attendeesWithCity.value.length > 0
)

/** Re-geocode only when completed + unique city keys change (not on every attendees refetch). */
const attendeeGeoFingerprint = computed(() => {
  if (!isCompleted.value) return `0:${attendees.value.length}`
  const keys = new Set<string>()
  for (const a of attendees.value) {
    if (!(a.city ?? '').trim()) continue
    keys.add(`${(a.city ?? '').trim()}|${(a.district ?? '').trim()}|${(a.country ?? '').trim()}`)
  }
  return `1:${[...keys].sort().join('||')}`
})

async function buildAttendeePoints() {
  const list = attendeesWithCity.value
  if (!list.length) {
    attendeePoints.value = []
    return
  }
  mapLoading.value = true
  geocodeEmpty.value = false
  attendeePoints.value = []
  try {
    const keyToCoords = new Map<string, { lat: number; lng: number }>()
    const keys = [...new Set(list.map((a) => `${(a.city ?? '').trim()}|${(a.district ?? '').trim()}|${(a.country ?? '').trim()}`))]
    for (const key of keys) {
      const [city, district, country] = key.split('|')
      const params = new URLSearchParams()
      params.set('city', city ?? '')
      if (district) params.set('district', district)
      if (country) params.set('country', country)
      const res = await api.get<{ lat: number; lng: number } | null>(
        `/qth/geocode?${params.toString()}`
      )
      if (res && Number.isFinite(res.lat) && Number.isFinite(res.lng)) {
        keyToCoords.set(key, { lat: res.lat, lng: res.lng })
      }
    }
    const keyIndex = new Map<string, number>()
    const out: AttendeePoint[] = []
    for (const a of list) {
      const k = `${(a.city ?? '').trim()}|${(a.district ?? '').trim()}|${(a.country ?? '').trim()}`
      const coords = keyToCoords.get(k)
      if (!coords) continue
      const idx = keyIndex.get(k) ?? 0
      keyIndex.set(k, idx + 1)
      const offset = 0.006
      const row = Math.floor(idx / 4)
      const col = idx % 4
      out.push({
        attendee: a,
        lat: coords.lat + (row - 1.5) * offset,
        lng: coords.lng + (col - 1.5) * offset
      })
    }
    attendeePoints.value = out
  } catch (err) {
    attendeePoints.value = []
    console.warn('[NetDetail] Harita noktaları alınamadı (geocode/API hatası):', err)
  } finally {
    geocodeEmpty.value = attendeePoints.value.length === 0
    mapLoading.value = false
  }
}

function getPopupContent(a: Attendee): string {
  const qth = [a.district, a.city, a.country].filter(Boolean).join(', ')
  const r = a.readability
  const sig = a.signalStrength
  const signal = [r, sig].filter((v) => v != null).join('/')
  const popupQth = String(t('netDetail.popupQth'))
  const popupSignal = String(t('netDetail.popupSignal'))
  const profileLabel = String(t('operators.profile'))
  const profileHref = a.operatorId ? `/operators/${encodeURIComponent(a.operatorId)}` : ''
  return `
    <div class="min-w-[12rem] rounded-md border bg-background py-2 px-3 text-left">
      <div class="font-semibold text-sm">${escapeHtml(a.callSign)}</div>
      ${qth ? `<div class="text-xs mt-1.5"><span class="text-muted-foreground">${escapeHtml(popupQth)}:</span> ${escapeHtml(qth)}</div>` : ''}
      ${signal ? `<div class="text-xs"><span class="text-muted-foreground">${escapeHtml(popupSignal)}:</span> ${escapeHtml(signal)}</div>` : ''}
      ${profileHref ? `<a href="${escapeHtml(profileHref)}" class="text-xs mt-1.5 inline-block text-primary hover:underline focus:underline">${escapeHtml(profileLabel)}</a>` : ''}
    </div>
  `
}

function createAttendeeMarkerIcon(callSign: string, mine: boolean): L.DivIcon {
  const tone = mine ? 'bg-primary text-primary-foreground border-background' : 'bg-card text-foreground border-primary/60'
  return L.divIcon({
    className: 'net-detail-attendee-marker',
    html: `<span class="flex items-center justify-center min-w-[2rem] h-6 px-1.5 rounded-md text-xs font-medium border ${tone}">${escapeHtml(callSign)}</span>`,
    iconSize: [80, 24],
    iconAnchor: [40, 12]
  })
}

/** One primary scale: the larger the share of attendees, the stronger the cluster. */
function clusterToneByRatio(count: number, total: number): string {
  const ratio = count / Math.max(total, 1)
  if (ratio <= 0.33) return 'bg-primary/70'
  if (ratio <= 0.66) return 'bg-primary/85'
  return 'bg-primary'
}

function updateCluster() {
  const map = leafletMapInstance.value
  if (!map || !attendeePoints.value.length) return
  if (clusterGroupInstance) {
    map.removeLayer(clusterGroupInstance)
    clusterGroupInstance = null
  }
  const markerClusterGroupFn = (L as any).markerClusterGroup
  if (!markerClusterGroupFn) return
  const totalMarkers = attendeePoints.value.length
  const group = markerClusterGroupFn({
    chunkedLoading: true,
    maxClusterRadius: 60,
    iconCreateFunction(cluster: { getChildCount: () => number }) {
      const count = cluster.getChildCount()
      return L.divIcon({
        className: 'net-detail-cluster',
        html: `<span class="flex size-10 items-center justify-center rounded-full border-2 border-background text-sm font-semibold text-primary-foreground ${clusterToneByRatio(count, totalMarkers)}">${count}</span>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
      })
    },
  })
  for (const { attendee, lat, lng } of attendeePoints.value) {
    const marker = L.marker([lat, lng], {
      icon: createAttendeeMarkerIcon(attendee.callSign, attendee.id === myAttendee.value?.id)
    })
    marker.bindPopup(getPopupContent(attendee), { className: 'net-detail-popup' })
    group.addLayer(marker)
  }
  group.addTo(map)
  clusterGroupInstance = group
  const bounds = clusterGroupInstance.getBounds?.()
  if (bounds?.isValid?.()) map.fitBounds(bounds, { padding: [24, 24], maxZoom: 12 })
}

function onMapReady(leafletMap: LeafletMap) {
  leafletMapInstance.value = mapRef.value?.leafletObject ?? leafletMap
  nextTick(() => updateCluster())
}

watch(mapRef, (map) => {
  if (map) return
  leafletMapInstance.value = null
  clusterGroupInstance = null
})

watch(
  () => [attendeePoints.value, leafletMapInstance.value] as const,
  () => updateCluster(),
  { flush: 'post' }
)
watch(
  attendeeGeoFingerprint,
  () => {
    if (!showMapSection.value) {
      attendeePoints.value = []
      mapLoading.value = false
      return
    }
    void buildAttendeePoints()
  },
  { immediate: true },
)

const geographicDistribution = computed(() => {
  const list = attendees.value
  const byCountry = new Map<string, number>()
  const byCity = new Map<string, number>()
  const byDistrict = new Map<string, number>()
  for (const a of list) {
    const country = (a.country ?? '').trim()
    if (country) {
      byCountry.set(country, (byCountry.get(country) ?? 0) + 1)
    }
    const city = (a.city ?? '').trim()
    if (city) {
      byCity.set(city, (byCity.get(city) ?? 0) + 1)
    }
    const district = (a.district ?? '').trim()
    if (district) {
      byDistrict.set(district, (byDistrict.get(district) ?? 0) + 1)
    }
  }
  const sortByCount = (a: { label: string; count: number }, b: { label: string; count: number }) => b.count - a.count
  return {
    byCountry: Array.from(byCountry.entries())
      .map(([label, count]) => ({ label, count }))
      .sort(sortByCount),
    byCity: Array.from(byCity.entries())
      .map(([label, count]) => ({ label, count }))
      .sort(sortByCount),
    byDistrict: Array.from(byDistrict.entries())
      .map(([label, count]) => ({ label, count }))
      .sort(sortByCount),
  }
})

const attendeeActions = computed<ActionMenuItem[]>(() => {
  const actions: ActionMenuItem[] = []
  const status = netStatus.value
  if (canManageNet.value && status === 'completed' && !showAddAttendeeForm.value) {
    actions.push({ key: 'add', label: t('netDetail.addAttendee'), icon: Plus, onSelect: () => { showAddAttendeeForm.value = true } })
  }
  if (canManageNet.value && (status === 'active' || status === 'completed')) {
    actions.push({ key: 'import', label: t('netDetail.importFromExcel'), icon: FileUp, onSelect: () => { isImportSheetOpen.value = true } })
  }
  const mine = myAttendee.value
  if (showDownloadMyCertificate.value && mine) {
    actions.push({ key: 'my-certificate', label: t('netDetail.downloadMyCertificate'), icon: Award, onSelect: () => downloadCertificate(mine) })
  }
  if (attendees.value.length > 0) {
    actions.push(
      { key: 'excel', label: t('netDetail.exportExcelTooltip'), icon: FileSpreadsheet, disabled: isExporting.value, onSelect: exportToExcel },
      { key: 'pdf', label: t('netDetail.exportPdfTooltip'), icon: Printer, disabled: isExporting.value, onSelect: exportToPdf },
      { key: 'png', label: t('netDetail.exportPngTooltip'), icon: Image, disabled: isExporting.value, onSelect: exportToPng },
    )
    if (isMember.value) {
      actions.push({ key: 'share', label: t('netDetail.shareReportAsPng'), icon: Share2, disabled: isSharing.value || isExporting.value, onSelect: openShareFlow })
    }
    if (canManageNet.value && net.value?.certificateTemplate && status === 'completed') {
      actions.push({ key: 'certificates', label: t('certificates.downloadAll'), icon: Award, disabled: isExporting.value, onSelect: exportCertificates })
    }
  }
  return actions
})
watch(
  () => net.value?.certificateTemplate?.id,
  (id) => {
    if (id) fetchCertificatePreview()
    else certificatePreview.value = null
  },
  { immediate: true }
)

function loadPage() {
  loadState.value = 'loading'
  Promise.all([fetchNet(), fetchAttendees()]).then(() => {
    if (net.value && netStatus.value !== 'completed' && route.query.tab !== undefined) {
      // Only completed nets have tabs.
      const query = { ...route.query }
      delete query.tab
      void router.replace({ query, hash: route.hash })
    }
  })
}

onMounted(loadPage)

onUnmounted(() => {
  if (clusterGroupInstance && leafletMapInstance.value) {
    leafletMapInstance.value.removeLayer(clusterGroupInstance)
    clusterGroupInstance = null
  }
})

/** Stored total, else end minus start; `null` when neither is above 0. */
const durationMinutes = computed(() => {
  const n = net.value
  if (!n?.startedAt || !n.endedAt) return null
  const minutes = (n.totalDurationMinutes ?? 0) > 0
    ? n.totalDurationMinutes!
    : Math.round((new Date(n.endedAt).getTime() - new Date(n.startedAt).getTime()) / 60000)
  return minutes > 0 ? minutes : null
})

/** The map tab and the summary map need at least one geocoded attendee. */
const showMapTab = computed(() => showMapSection.value && !geocodeEmpty.value)

const pageTabs = computed<PageTab[]>(() => [
  { value: 'attendees', label: t('tabs.attendees'), count: attendeesLoaded.value ? attendees.value.length : null },
  { value: 'map', label: t('tabs.map'), visible: showMapTab.value },
  { value: 'stats', label: t('tabs.stats') },
])

const canManageNet = computed(() => {
  if (!net.value) return false
  const branchId = net.value.branchId ?? net.value.branch?.id
  if (!branchId) return false
  if (auth.canLeadBranch(branchId)) return true
  if (net.value.operator.user?.id === auth.user?.id) return true
  return false
})

/** Düzenleme ve paylaşım bağlantısı API'de üye ve üstüne açıktır. */
const isMember = computed(() => auth.hasRole('member'))

/** Çevrim silme: süper admin veya ilgili şubede şube yöneticisi/başkan (çevrim operatörü tek başına yetmez). */
const canDeleteNet = computed(() => {
  if (!net.value) return false
  const branchId = net.value.branchId ?? net.value.branch?.id
  if (!branchId) return false
  return auth.canLeadBranch(branchId)
})

watch(netStatus, (status) => {
  if (status === 'active') {
    showAddAttendeeForm.value = true
  } else if (status === 'completed') {
    showAddAttendeeForm.value = false
  }
})

const myAttendee = computed(() => {
  const opId = auth.user?.operator?.id
  if (!opId || !attendees.value.length) return null
  return attendees.value.find((a) => a.operatorId === opId) ?? null
})

const showDownloadMyCertificate = computed(
  () =>
    !!net.value?.certificateTemplate &&
    netStatus.value === 'completed' &&
    !!myAttendee.value
)

const summary = ref<NetSummary | null>(null)
const summaryFailed = ref(false)

const fetchSummary = async () => {
  const id = net.value?.id
  if (!id) return
  summaryFailed.value = false
  try {
    const data = await api.get<NetSummary>(`/net/${id}/summary`)
    if (net.value?.id === id) summary.value = data
  } catch {
    summary.value = null
    summaryFailed.value = true
  }
}

// Refetched when anything the summary is computed from changes.
watch(
  () => {
    if (!isCompleted.value || (!attendeesLoaded.value && !attendeesFailed.value)) return null
    return [
      net.value?.id,
      net.value?.endedAt,
      net.value?.totalDurationMinutes,
      ...attendees.value.map((a) => `${a.id}:${a.readability}:${a.signalStrength}`),
    ].join('|')
  },
  (key) => {
    if (key) void fetchSummary()
  },
)

const fetchNet = async () => {
  try {
    const data = await api.get<Net>(`/net/${route.params.id}`)
    net.value = data
    if (data.certificateTemplate && data.endedAt) {
      try {
        const r = await api.get<{ canDownloadOthers: boolean }>(
          `/net/${route.params.id}/certificate/can-download-others`
        )
        canDownloadOthersCertificates.value = r.canDownloadOthers
      } catch {
        canDownloadOthersCertificates.value = false
      }
    } else {
      canDownloadOthersCertificates.value = false
    }
    loadState.value = 'ready'
  } catch (error) {
    loadState.value = loadFailureState(error)
  }
}

interface AttendeeResponse {
  id: string
  callSign: string
  name?: string
  country?: string
  city?: string
  district?: string
  readability?: number
  signalStrength?: number
  createdAt: string
  operator?: {
    id?: string
    user?: {
      picture?: string
    }
  }
}

const fetchAttendees = async () => {
  isLoadingAttendees.value = true
  attendeesFailed.value = false
  try {
    const data = await api.get<AttendeeResponse[]>(`/net/${route.params.id}/attendee`)
    attendees.value = data.map(a => ({
      ...a,
      picture: a.operator?.user?.picture || null,
      operatorId: a.operator?.id
    }))
    attendeesLoaded.value = true
  } catch {
    attendees.value = []
    attendeesFailed.value = true
  } finally {
    isLoadingAttendees.value = false
  }
}

const startNet = async (withOperator: boolean) => {
  try {
    await api.patch(`/net/${route.params.id}/start`, {
      addOperatorAsAttendee: withOperator
    })
    await fetchNet()
    await fetchAttendees()
    toast.success(t('netDetail.netStarted'))
  } catch (error) {
    const msg = (error as { message?: string })?.message
    toast.error(translateError(msg || 'error.serverError'))
  }
}

const endNet = async () => {
  try {
    await api.patch(`/net/${route.params.id}/end`)
    await fetchNet()
    toast.success(t('netDetail.netEnded'))
  } catch (error) {
    toast.error(translateError((error as ApiError).message))
  }
}

const openEditNet = () => {
  isEditNetSheetOpen.value = true
}

const handleNetUpdated = async () => {
  await fetchNet()
  isEditNetSheetOpen.value = false
}

const openEditAttendee = (attendee: Attendee) => {
  editingAttendee.value = attendee
  isEditSheetOpen.value = true
}

const handleAttendeeUpdated = async () => {
  await fetchAttendees()
  isEditSheetOpen.value = false
  editingAttendee.value = null
}

const deleteAttendee = async (attendee: Attendee) => {
  // Read before the dialog opens: the route can change while it waits for an answer.
  const netId = route.params.id
  const confirmed = await confirm({
    description: t('netDetail.confirmDelete', { callSign: attendee.callSign }),
    confirmLabel: t('common.delete'),
    destructive: true,
  })
  if (!confirmed) return

  try {
    await api.delete(`/net/${netId}/attendee/${attendee.id}`)
    await fetchAttendees()
    if (net.value) net.value.attendeeCount = attendees.value.length
    toast.success(t('netDetail.attendeeDeleted'))
  } catch (error) {
    toast.error(translateError((error as ApiError).message))
  }
}

const handleAttendeeAdded = async () => {
  await fetchAttendees()
  if (net.value) net.value.attendeeCount = attendees.value.length
  if (netStatus.value === 'completed') {
    showAddAttendeeForm.value = false
  }
}

const handleAttendeesImported = async () => {
  await fetchAttendees()
  if (net.value) net.value.attendeeCount = attendees.value.length
}

const certificatePreviewImageUrl = computed(() => {
  const path = certificatePreview.value?.imagePath ?? net.value?.certificateTemplate?.imagePath
  if (!path) return ''
  if (path.startsWith('http')) return path
  const base = (import.meta.env.VITE_API_URL || '').replace(/\/api$/, '')
  return `${base}${path}`
})

const fetchCertificatePreview = async () => {
  if (!net.value?.certificateTemplate?.id || !route.params.id) {
    certificatePreview.value = null
    return
  }
  isLoadingCertificatePreview.value = true
  try {
    const data = await api.get<CertificatePreview | null>(`/net/${route.params.id}/certificate/preview`)
    certificatePreview.value = data
  } catch {
    certificatePreview.value = null
  } finally {
    isLoadingCertificatePreview.value = false
  }
}

const formatReadabilitySignal = (a: Attendee) => {
  const r = a.readability
  const s = a.signalStrength
  if (r == null && s == null) return ''
  return `${r ?? '-'}/${s ?? '-'}`
}

const downloadBlob = (blob: Blob, filename: string) => {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  URL.revokeObjectURL(link.href)
}

const exportCertificates = async () => {
  if (!net.value || isExporting.value) return
  isExporting.value = true
  try {
    const res = await fetch(`${API_BASE}/net/${route.params.id}/certificate/download-all`, { credentials: 'include' })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || 'error.serverError')
    }
    const blob = await res.blob()
    const name = (net.value.name || 'net').replace(/[/\\?%*:|"<>]/g, '-')
    downloadBlob(blob, `${name}-certificates.zip`)
    toast.success(t('certificates.downloadAllSuccess'))
  } catch (e: unknown) {
    const msg = (e instanceof Error ? e.message : null) || 'error.serverError'
    toast.error(translateError(msg))
  } finally {
    isExporting.value = false
  }
}

const downloadCertificate = async (attendee: Attendee) => {
  if (!net.value) return
  try {
    const res = await fetch(`${API_BASE}/net/${route.params.id}/certificate/${attendee.id}`, { credentials: 'include' })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error((err as { message?: string }).message || 'error.serverError')
    }
    const blob = await res.blob()
    const cd = res.headers.get('Content-Disposition')
    const filename =
      getFilenameFromContentDisposition(cd) ??
      `${(attendee.callSign || attendee.id).replace(/[/\\?%*:|"<>]/g, '-')}-certificate.pdf`
    downloadBlob(blob, filename)
    toast.success(t('certificates.downloadSuccess'))
  } catch (e: unknown) {
    const msg = (e instanceof Error ? e.message : null) || 'error.serverError'
    toast.error(translateError(msg))
  }
}

const exportToExcel = async () => {
  if (!net.value) return
  try {
    const XLSX = await import('xlsx')
    const sorted = await api.get<Attendee[]>(`/net/${route.params.id}/attendee?sort=ASC`)
    const headers = ['#', t('operators.callSign'), t('operators.name'), t('operators.qth'), t('operators.signal'), t('netReport.joinTime')]
    const rows = sorted.map((a, i) => {
      const qth = [a.district, a.city].filter(Boolean).join(', ') || '-'
      return [i + 1, a.callSign || '', a.name || '', qth, formatReadabilitySignal(a), dateTime(a.createdAt)]
    })
    const workbook = XLSX.utils.book_new()
    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows])
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Attendees')
    const filename = `${net.value.name.replace(/[/\\?%*:|"<>]/g, '-')}.xlsx`
    XLSX.writeFile(workbook, filename)
    toast.success(t('netReport.exportSuccess'))
  } catch {
    toast.error(t('error.serverError'))
  }
}

const escapeHtml = (s: string) => String(s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;')

const prepareReportCanvas = async (): Promise<HTMLCanvasElement | null> => {
  if (!net.value) return null
  const sorted = await api.get<Attendee[]>(`/net/${route.params.id}/attendee?sort=ASC`)
  exportAttendees.value = sorted
  await nextTick()
  await new Promise(r => requestAnimationFrame(r))
  return captureReportCanvas()
}

const captureReportCanvas = async (): Promise<HTMLCanvasElement | null> => {
  const templateEl = pngReportRef.value?.templateRef ?? null
  if (!net.value) return null
  return captureNetReportCanvas(templateEl as HTMLElement | null, {
    mapReady: pngReportRef.value?.mapReady,
  })
}

const exportToPng = async () => {
  if (!net.value || isExporting.value) return
  isExporting.value = true
  try {
    const canvas = await prepareReportCanvas()
    if (canvas) {
      const link = document.createElement('a')
      link.href = canvas.toDataURL('image/png')
      link.download = `${net.value.name.replace(/[/\\?%*:|"<>]/g, '-')}.png`
      link.click()
      toast.success(t('netReport.exportSuccess'))
    } else {
      toast.error(t('error.serverError'))
    }
  } catch {
    toast.error(t('error.serverError'))
  } finally {
    isExporting.value = false
  }
}

const escapeCssString = (value: string) => value
  .replace(/\\/g, '\\\\')
  .replace(/"/g, '\\"')
  .replace(/\r\n|\r|\n/g, '\\A ')
  .replace(/</g, '\\3C ')

const reportPrintStyles = (netName: string, dateLine: string, branchLine: string) => {
  const runningTitle = [netName, dateLine].filter(Boolean).join(' · ')
  const pageLabel = t('netReport.pageOf', { page: '__PAGE__', total: '__TOTAL__' })
  const [pageBefore = '', pageAfterNumber = ''] = pageLabel.split('__PAGE__')
  const [pageMiddle = '', pageAfterTotal = ''] = pageAfterNumber.split('__TOTAL__')
  return `
@page { size: A4 portrait; margin: 13mm 12mm 14mm; background: #fbf8f0;
  @bottom-left { content: "${escapeCssString(branchLine)}"; color: #6b6a60; font: 10px 'IBM Plex Sans', sans-serif; }
  @bottom-right { content: "${escapeCssString(pageBefore)}" counter(page) "${escapeCssString(pageMiddle)}" counter(pages) "${escapeCssString(pageAfterTotal)}"; color: #6b6a60; font: 10px 'IBM Plex Sans', sans-serif; }
  @top-left { content: "${escapeCssString(runningTitle)}"; color: #6b6a60; font: 10px 'IBM Plex Sans', sans-serif; }
}
@page :first { @top-left { content: none; } }
html, body { margin: 0; padding: 0; background: #fbf8f0; }
* { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.net-report-pdf { width: 100% !important; }
.net-report-pdf { box-sizing: border-box; color: #1d201c; font-family: 'IBM Plex Sans', sans-serif; padding: 0 2px; }
.pdf-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; margin-bottom: 16px; }
.pdf-heading { display: flex; align-items: flex-start; gap: 14px; min-width: 0; }
.pdf-logo { width: 74px; height: 74px; object-fit: contain; flex: none; }
.pdf-heading-copy { min-width: 0; }.pdf-branch { color: #34472e; font: 700 16px/1.2 'Barlow Semi Condensed', sans-serif; margin: 0 0 4px; }
.pdf-net-name { margin: 0 0 5px; font: 700 22px/1.12 'Barlow Semi Condensed', sans-serif; overflow-wrap: anywhere; }
.pdf-date { color: #6b6a60; font-size: 11px; }.pdf-meta { flex: none; min-width: 170px; text-align: right; font-size: 11px; line-height: 1.55; }
.pdf-meta-line { white-space: nowrap; }.pdf-mono { font-family: 'IBM Plex Mono', monospace; font-weight: 500; }
.pdf-rule { height: 3px; background: #34472e; margin-bottom: 14px; }
.pdf-summary { display: grid; grid-template-columns: minmax(0, 1fr) 170px; align-items: center; gap: 20px; margin-bottom: 12px; }
.pdf-summary-no-map { grid-template-columns: 1fr; }.pdf-map-wrap { min-width: 0; }.pdf-map-wrap .report-map { display: block; max-width: 100%; height: auto; }
.pdf-stats { display: flex; flex-direction: column; gap: 5px; }.pdf-stat { display: flex; align-items: baseline; gap: 8px; }
.pdf-stat strong { font: 700 28px/1 'Barlow Semi Condensed', sans-serif; }.pdf-stat span { color: #6b6a60; font-size: 12px; }
.pdf-summary-details { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin: 0 0 15px; }
.pdf-detail-block h2 { margin: 0 0 7px; font: 700 13px/1.2 'Barlow Semi Condensed', sans-serif; }
.pdf-segment-bar { display: flex; height: 12px; overflow: hidden; }.pdf-segment-legend { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 6px; font-size: 9px; }
.pdf-segment-legend span { display: inline-flex; align-items: center; gap: 4px; }.pdf-segment-legend i { width: 7px; height: 7px; flex: none; }
.pdf-flow { position: relative; display: flex; align-items: flex-end; justify-content: space-between; height: 55px; border-bottom: 1px solid #d8ceb2; }
.pdf-flow-dot { position: absolute; width: 6px; height: 6px; border-radius: 50%; background: #34472e; transform: translateX(-50%); }
.pdf-flow-bar { flex: 1; max-width: 9px; background: #34472e; margin: 0 1px; }.pdf-flow-axis { display: flex; justify-content: space-between; gap: 3px; margin-top: 4px; color: #6b6a60; font: 9px 'IBM Plex Mono', monospace; }
.pdf-table-title { margin: 0 0 6px; font: 700 17px/1.2 'Barlow Semi Condensed', sans-serif; }.pdf-empty { margin: 20px 0; color: #6b6a60; }
.pdf-attendees-table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 10.5px; }
.pdf-col-index { width: 6%; }.pdf-col-call { width: 19%; }.pdf-col-name { width: 23%; }.pdf-col-qth { width: 25%; }.pdf-col-signal { width: 12%; }.pdf-col-time { width: 15%; }
.pdf-attendees-table thead { display: table-header-group; }
.pdf-attendees-table th { padding: 5px 6px; border-bottom: 1.5px solid #1d201c; text-align: left; font: 700 10px/1.2 'Barlow Semi Condensed', sans-serif; }
.pdf-attendees-table th:last-child { text-align: right; }
.pdf-attendees-table td { padding: 7px 6px; border-bottom: 1px solid #e2d9bd; vertical-align: middle; overflow-wrap: anywhere; }
.pdf-row-number,.pdf-join-time { color: #6b6a60; font-family: 'IBM Plex Mono', monospace; font-size: 9.5px; }.pdf-call-sign { font-family: 'IBM Plex Mono', monospace; font-size: 10px; font-weight: 600; }
.pdf-qth-province { color: #6b6a60; font-size: 9px; }.pdf-join-time { text-align: right; white-space: nowrap; }.pdf-table-total { margin: 8px 6px 0; text-align: right; font-size: 10px; }
.pdf-attendees-table tr { break-inside: avoid; page-break-inside: avoid; }
`
}

const exportToPdf = async () => {
  if (!net.value || isExporting.value) return
  isExporting.value = true
  // Open the window synchronously, inside the click handler, so popup blockers allow it.
  const win = window.open('', '_blank')
  if (!win) {
    toast.error(t('error.serverError'))
    isExporting.value = false
    return
  }
  const netName = net.value.name
  try {
    const sorted = await api.get<Attendee[]>(`/net/${route.params.id}/attendee?sort=ASC`)
    exportAttendees.value = sorted
    isPdfLayoutReady.value = true
    await nextTick()
    await new Promise(r => requestAnimationFrame(r))
    const report = pdfReportRef.value
    const mapReady = report?.loadedPromise
    if (!mapReady) throw new Error('report map did not initialize')
    await mapReady
    await nextTick()
    const templateEl = report.$el as HTMLElement | undefined
    if (!templateEl) throw new Error('report template is not rendered')
    const reportClone = templateEl.cloneNode(true) as HTMLElement
    const liveMap = templateEl.querySelector('svg.report-map')
    const clonedMap = reportClone.querySelector('svg.report-map')
    if (report.available && liveMap && !clonedMap) {
      const mapWrap = reportClone.querySelector('.pdf-map-wrap')
      if (mapWrap) mapWrap.appendChild(liveMap.cloneNode(true))
    }
    reportClone.style.position = 'static'
    reportClone.style.left = 'auto'
    reportClone.style.top = 'auto'
    const title = escapeHtml(netName)
    const model = pdfReportModel.value
    if (!model) throw new Error('report model is not available')
    win.document.write(`<!DOCTYPE html><html lang="${escapeHtml(locale.value)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><style>${getReportFontFaceStyles()}${reportPrintStyles(model.header.netName, model.header.dateLine, model.header.branchLine)}</style></head><body>${reportClone.outerHTML}</body></html>`)
    win.addEventListener('load', async () => {
      await loadReportFonts(win.document)
      await Promise.all(Array.from(win.document.images).map(image => image.complete ? Promise.resolve() : new Promise<void>(resolve => {
        image.addEventListener('load', () => resolve(), { once: true })
        image.addEventListener('error', () => resolve(), { once: true })
      })))
      win.focus()
      win.print()
    }, { once: true })
    win.document.close()
  } catch {
    win.close()
    toast.error(t('error.serverError'))
  } finally {
    isExporting.value = false
  }
}

const showDeleteNetDialog = ref(false)
const isDeletingNet = ref(false)

const confirmDeleteNet = async () => {
  if (!net.value || isDeletingNet.value) return
  isDeletingNet.value = true
  try {
    await api.delete(`/net/${net.value.id}`)
    toast.success(t('netDetail.deleteNetSuccess'))
    showDeleteNetDialog.value = false
    router.push('/nets')
  } catch (error: unknown) {
    const err = error as { message?: string }
    toast.error(translateError(err.message || 'error.serverError'))
  } finally {
    isDeletingNet.value = false
  }
}

</script>

<template>
  <AppLayout :title="net?.name ?? t('nav.nets')" :breadcrumb-label="net?.name ?? '...'">
    <template #actions>
      <ActionMenu v-if="net && netHeader" :actions="netHeader.headerActions" :visible="2" size="default" />
    </template>

    <DetailPageSkeleton v-if="loadState === 'loading'" />

    <EmptyState v-else-if="loadState === 'notFound'" :message="t('error.notFound')">
      <template #action>
        <Button as-child variant="outline" size="sm">
          <RouterLink to="/nets">{{ t('common.backToList') }}</RouterLink>
        </Button>
      </template>
    </EmptyState>

    <EmptyState v-else-if="loadState === 'error' || !net" variant="error" @retry="loadPage" />

    <div v-else class="space-y-6">
      <NetHeader ref="netHeader" :net="net" :can-manage="canManageNet" :can-edit="canManageNet && isMember" :can-delete="canDeleteNet"
        :is-admin="canManageNet" :attendees-count="attendees.length" :is-exporting="isExporting"
        @start="startNet" @end="endNet" @edit="openEditNet" @delete="showDeleteNetDialog = true"
        @export-excel="exportToExcel" @export-pdf="exportToPdf"
        @export-png="exportToPng" @export-certificates="exportCertificates" @share-report="openShareFlow">
        <template v-if="net?.certificateTemplate && (certificatePreviewImageUrl || isLoadingCertificatePreview)"
          #certificate>
          <div class="rounded-lg border bg-muted/30 overflow-hidden">
            <Skeleton v-if="isLoadingCertificatePreview" class="aspect-[4/3] max-h-32 w-full rounded-none" />
            <img v-else-if="certificatePreviewImageUrl" :src="certificatePreviewImageUrl"
              :alt="t('certificates.template')" class="w-full aspect-[4/3] object-contain max-h-32" />
          </div>
        </template>
      </NetHeader>

      <DefineAttendees>
        <AddAttendeePanel v-if="canManageNet && (netStatus === 'active' || (netStatus === 'completed' && showAddAttendeeForm))" :net-id="(route.params.id as string)"
          :attendees="attendees" :priority-branch-id="net?.branch?.id" :net-date="netDate" @attendee-added="handleAttendeeAdded" />

        <EmptyState v-if="attendeesFailed" variant="error" @retry="fetchAttendees" />

        <AttendeeList v-else :attendees="attendees" :is-loading="isLoadingAttendees" :can-manage="canManageNet"
          :show-certificate-download="!!(net?.certificateTemplate && netStatus === 'completed')"
          :can-download-others-certificates="canDownloadOthersCertificates"
          :current-user-operator-id="auth.user?.operator?.id" :highlight-own="isCompleted" @edit="openEditAttendee" @delete="deleteAttendee"
          @download-certificate="downloadCertificate"
        >
          <template #actions>
            <ActionMenu :actions="attendeeActions" :visible="2" />
          </template>
        </AttendeeList>
      </DefineAttendees>

      <template v-if="isCompleted">
        <NetSummaryCard
          :summary="summary"
          :failed="summaryFailed"
          :attendee-count="attendeesLoaded ? attendees.length : null"
          :duration-minutes="durationMinutes"
          :distribution="geographicDistribution"
          :show-certificate="showDownloadMyCertificate"
          :can-share="canManageNet && isMember"
          :is-sharing="isSharing || isExporting"
          @certificate="myAttendee && downloadCertificate(myAttendee)"
          @share="openShareFlow"
          @retry="fetchSummary"
        />

        <PageTabs :tabs="pageTabs" default-value="attendees" :ready="attendeesLoaded || attendeesFailed">
          <template #attendees>
            <ReuseAttendees />
          </template>
          <template #map>
            <Card as="section" class="min-w-0">
              <SectionHeader as="h2" :title="t('stats.net.mapTitle')" class="mb-0" />
              <p class="text-xs text-muted-foreground">
                {{ t('netDetail.participantsMapDesc') }}
              </p>
              <div class="relative isolate z-0 rounded-lg overflow-hidden border h-80 lg:h-128 bg-muted/30">
                <Skeleton v-if="mapLoading" class="size-full rounded-none" />
                <LMap v-else ref="mapRef" :use-global-leaflet="true" :center="MAP_DEFAULT_CENTER" :zoom="MAP_DEFAULT_ZOOM"
                  class="size-full rounded-lg" :options="{ zoomControl: true }"
                  @ready="onMapReady">
                  <LTileLayer :url="tileLayerUrl" :attribution="tileLayerAttribution" />
                </LMap>
              </div>
            </Card>
          </template>
          <template #stats>
            <NetStatsTab
              :distribution="geographicDistribution"
              :summary="summary"
            />
          </template>
        </PageTabs>
      </template>

      <template v-else>
        <Separator class="my-8" />

        <div v-if="netStatus === 'active'" class="border-t pt-6">
          <SectionHeader as="h2" :icon="Users">
            {{ t('netDetail.attendees') }}
            <span class="text-muted-foreground font-normal">({{ attendees.length }})</span>
          </SectionHeader>

          <ReuseAttendees />
        </div>
      </template>
    </div>

    <EditAttendeeSheet v-if="editingAttendee" :open="isEditSheetOpen" :attendee="editingAttendee"
      :net-id="(route.params.id as string)" @update:open="isEditSheetOpen = $event" @updated="handleAttendeeUpdated" />

    <ImportAttendeesSheet :open="isImportSheetOpen" :net-id="(route.params.id as string)"
      @update:open="isImportSheetOpen = $event" @imported="handleAttendeesImported" />

    <EditNetSheet v-if="net" :open="isEditNetSheetOpen" :net="net as any" @update:open="isEditNetSheetOpen = $event"
      @updated="handleNetUpdated" />

    <NetReportPdf v-if="net && pdfReportModel && isPdfLayoutReady" ref="pdfReportRef" :model="pdfReportModel" :locale="locale"
      style="position: fixed; left: -10000px; top: 0; z-index: -1; width: 186mm" />
    <NetReportPng v-if="net" ref="pngReportRef" :net="net" :attendees="exportAttendees" />

    <ConfirmDialog
      v-model:open="showDeleteNetDialog"
      :title="t('netDetail.deleteNet')"
      :description="t('netDetail.deleteNetConfirm', { name: net?.name ?? '' })"
      :confirm-label="t('common.delete')"
      destructive
      :loading="isDeletingNet"
      @confirm="confirmDeleteNet"
    />

  </AppLayout>
  <ShareReportSheet :open="shareDialogOpen" :share-url="shareUrl" :share-qr-data-url="shareQrDataUrl"
    @update:open="shareDialogOpen = $event" />
</template>
