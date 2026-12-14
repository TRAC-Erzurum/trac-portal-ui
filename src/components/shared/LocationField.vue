<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { LMap, LMarker, LPopup, LTileLayer } from '@vue-leaflet/vue-leaflet'
import 'leaflet/dist/leaflet.css'
import { Search } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import AutocompleteCombobox from '@/components/shared/AutocompleteCombobox.vue'
import MapSelectionSummary from '@/components/shared/MapSelectionSummary.vue'
import { useAsyncStaleGuard } from '@/composables/useAsyncStaleGuard'
import {
  usePlaceLookup,
  type PlaceSearchResult,
  type ResolvedPlace,
} from '@/composables/usePlaceLookup'
import { useQthData } from '@/composables/useQthData'
import { useThemeStore } from '@/stores/theme'
import { withCartoApiKey } from '@/lib/carto'
import { WGS84ToMaidenhead, parseLocatorForMap } from '@/lib/maidenhead'
import { DEFAULT_COUNTRY, emptyLocation, type LocationValue } from '@/types/location'

const TURKEY_CENTER: [number, number] = [39.93, 32.85]
const MAP_ZOOM = 6
const GRID_ZOOM = 10
const FOCUS_ZOOM = 14

const props = withDefaults(
  defineProps<{
    modelValue: LocationValue | null
    showMap?: boolean
    showDistrict?: boolean
    /** When false, no outer border (e.g. inside sheet). */
    standalone?: boolean
    disabled?: boolean
    idPrefix?: string
  }>(),
  { showMap: true, showDistrict: true, standalone: true, disabled: false, idPrefix: undefined }
)

const emit = defineEmits<{
  'update:modelValue': [value: LocationValue]
}>()

const { t } = useI18n()
const themeStore = useThemeStore()
const { countries, loadCountries, cities, citiesData, getDistricts, loadCities } = useQthData()
const { resolvePlace, searchPlaces } = usePlaceLookup()

const generatedId = useId()
const baseId = computed(() => props.idPrefix ?? `location-${generatedId}`)

const value = computed(() => props.modelValue ?? emptyLocation())
const hasPoint = computed(() => value.value.lat != null && value.value.lng != null)

/* ---------- point <-> dropdown rule ---------- */

// The point that was confirmed without a resolved address. Editing the fields keeps it,
// because there is nothing to contradict. Tied to the coordinates so it cannot outlive them.
const unresolvedPoint = ref<string | null>(null)
const pointKey = (lat: number | null, lng: number | null) => `${lat},${lng}`

function keepPointOnEdit(lat: number, lng: number) {
  unresolvedPoint.value = pointKey(lat, lng)
}

defineExpose({ keepPointOnEdit })

function emitValue(next: LocationValue) {
  emit('update:modelValue', props.showDistrict ? next : { ...next, district: '' })
}

function manualChange(patch: Partial<Pick<LocationValue, 'country' | 'city' | 'district'>>) {
  cancelPending()
  const current = value.value
  const keepPoint =
    hasPoint.value && unresolvedPoint.value === pointKey(current.lat, current.lng)
  emitValue({
    country: current.country,
    city: current.city,
    district: current.district,
    ...patch,
    lat: keepPoint ? current.lat : null,
    lng: keepPoint ? current.lng : null,
    gridSquare: keepPoint ? (current.gridSquare ?? null) : null,
  })
}

const canClear = computed(() => {
  const v = value.value
  return (
    hasPoint.value ||
    !!v.city ||
    !!v.district ||
    !!v.gridSquare ||
    (!!v.country && v.country !== DEFAULT_COUNTRY)
  )
})

function clearLocation() {
  cancelPending()
  unresolvedPoint.value = null
  emit('update:modelValue', emptyLocation())
}

/* ---------- country / province / district ---------- */

const isTurkey = computed(() => value.value.country === DEFAULT_COUNTRY)
const countryNames = computed(() => countries.value.map((c) => c.name))

const cityInList = computed(() => cities.value.includes(value.value.city))
// Until the list has loaded the saved value is shown as it is.
const cityShown = computed(() =>
  cities.value.length === 0 || cityInList.value ? value.value.city : ''
)

// District first: with no province, every district is offered as "District (Province)".
const allDistrictByLabel = computed(() => {
  const entries = citiesData.value.flatMap((c) =>
    c.districts.map((d) => ({ label: `${d.name} (${c.name})`, city: c.name, district: d.name }))
  )
  entries.sort((a, b) => a.label.localeCompare(b.label, 'tr'))
  return new Map(entries.map((e) => [e.label, e] as const))
})

const districtOptions = computed(() =>
  cityInList.value ? getDistricts(value.value.city) : [...allDistrictByLabel.value.keys()]
)
const districtShown = computed(() => {
  if (cities.value.length === 0) return value.value.district
  return cityInList.value && districtOptions.value.includes(value.value.district)
    ? value.value.district
    : ''
})

const unlistedCity = computed(() =>
  value.value.city && !cityShown.value ? value.value.city : ''
)
const unlistedDistrict = computed(() =>
  value.value.district && !districtShown.value ? value.value.district : ''
)

function onCountryChange(country: string) {
  if (country === value.value.country) return
  manualChange({ country, city: '', district: '' })
}

function onCityChange(city: string) {
  if (city === value.value.city) return
  manualChange({ city, district: '' })
}

function onDistrictChange(district: string) {
  const match = cityInList.value ? undefined : allDistrictByLabel.value.get(district)
  if (match) {
    manualChange({ city: match.city, district: match.district })
    return
  }
  if (district === value.value.district) return
  manualChange({ district })
}

function onFreeCity(city: string | number) {
  onCityChange(String(city))
}

function onFreeDistrict(district: string | number) {
  if (String(district) === value.value.district) return
  manualChange({ district: String(district) })
}

/* ---------- map ---------- */

const mapRef = ref<{ leafletObject: L.Map } | null>(null)
const pendingMarkerRef = ref<{ leafletObject: L.Marker } | null>(null)

const pointLatLng = computed((): [number, number] | null => {
  const { lat, lng } = value.value
  return lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)
    ? [lat, lng]
    : null
})

const gridLatLng = computed((): [number, number] | null => {
  const parsed = value.value.gridSquare ? parseLocatorForMap(value.value.gridSquare) : null
  return parsed ? [parsed.wgs84.lat, parsed.wgs84.lng] : null
})

const markerLatLng = computed(() => pointLatLng.value ?? gridLatLng.value)

// Only updated while a marker exists. Clearing it (dropdown change) must not
// reset LMap's center prop, otherwise the map jumps back to Turkey.
const mapCenter = ref<[number, number]>(TURKEY_CENTER)

function focusMarker() {
  const map = mapRef.value?.leafletObject
  if (!map || !markerLatLng.value) return
  map.setView(markerLatLng.value, pointLatLng.value ? FOCUS_ZOOM : GRID_ZOOM, { animate: false })
}

watch(
  () => markerLatLng.value?.join(','),
  () => {
    if (!markerLatLng.value) return
    mapCenter.value = markerLatLng.value
    nextTick(focusMarker)
  },
  { immediate: true }
)

const tileLayerUrl = computed(() =>
  themeStore.effectiveTheme === 'dark'
    ? withCartoApiKey('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png')
    : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
)

const tileLayerAttribution = computed(() =>
  themeStore.effectiveTheme === 'dark' ? '© OpenStreetMap © CARTO' : '© OpenStreetMap'
)

const mapOptions = {
  dragging: true,
  scrollWheelZoom: true,
  doubleClickZoom: true,
  zoomControl: true,
  boxZoom: false,
  keyboard: true,
}

function onMapReady() {
  const map = mapRef.value?.leafletObject
  if (!map) return
  focusMarker()
  map.on('click', (e: L.LeafletMouseEvent) => {
    if (props.disabled) return
    // The world repeats horizontally; keep the longitude within -180..180.
    const { lat, lng } = map.wrapLatLng(e.latlng)
    results.value = []
    startPick(lat, lng)
  })
}

/* ---------- pending popup ---------- */

interface PendingPick {
  lat: number
  lng: number
  gridSquare: string
  status: 'loading' | 'ok' | 'unavailable'
  place: ResolvedPlace | null
}

const pending = ref<PendingPick | null>(null)
const pickGuard = useAsyncStaleGuard()
let popupTimer: ReturnType<typeof setTimeout> | undefined

const pendingAddress = computed(() => {
  const place = pending.value?.place
  if (!place) return ''
  const country = place.country && place.country !== DEFAULT_COUNTRY ? place.country : ''
  return [place.city, place.district, country].filter(Boolean).join(', ')
})

function openPendingPopup() {
  pendingMarkerRef.value?.leafletObject?.openPopup?.()
}

async function startPick(lat: number, lng: number) {
  const token = pickGuard.beginReplace()
  const pick = { lat, lng, gridSquare: WGS84ToMaidenhead({ lat, lng }, 6) }
  pending.value = { ...pick, status: 'loading', place: null }
  clearTimeout(popupTimer)
  nextTick(() => {
    popupTimer = setTimeout(openPendingPopup, 80)
  })

  const result = await resolvePlace(lat, lng)
  if (!pickGuard.isCurrent(token)) return
  pending.value =
    result.status === 'ok'
      ? { ...pick, status: 'ok', place: result.place }
      : { ...pick, status: 'unavailable', place: null }
  await nextTick()
  // The content grew: let Leaflet lay the popup out again and pan it into view.
  pendingMarkerRef.value?.leafletObject?.getPopup?.()?.update()
}

function retryPick() {
  if (pending.value) startPick(pending.value.lat, pending.value.lng)
}

function cancelPending() {
  pickGuard.beginReplace()
  clearTimeout(popupTimer)
  pending.value = null
}

function confirmPending() {
  const pick = pending.value
  if (!pick || pick.status === 'loading' || props.disabled) return
  const { lat, lng, place } = pick
  if (place) {
    // No resolved country (sea, unlisted territory) also leaves nothing to contradict.
    unresolvedPoint.value = place.country ? null : pointKey(lat, lng)
    emitValue({
      country: place.country ?? '',
      city: place.city ?? '',
      district: place.district ?? '',
      lat,
      lng,
    })
  } else {
    unresolvedPoint.value = pointKey(lat, lng)
    emitValue({
      country: value.value.country || DEFAULT_COUNTRY,
      city: '',
      district: '',
      lat,
      lng,
    })
  }
  cancelPending()
}

/* ---------- place search (Enter / button only) ---------- */

const query = ref('')
const results = ref<PlaceSearchResult[]>([])
const searching = ref(false)
const searchMessage = ref<'' | 'location.searchNoResults' | 'error.geocodeUnavailable'>('')
const searchGuard = useAsyncStaleGuard()

function onQueryInput() {
  searchGuard.beginReplace()
  searching.value = false
  results.value = []
  searchMessage.value = ''
}

async function runSearch() {
  const q = query.value.trim()
  if (!q || searching.value || props.disabled) return
  const token = searchGuard.beginReplace()
  searching.value = true
  results.value = []
  searchMessage.value = ''
  try {
    const found = await searchPlaces(q)
    if (!searchGuard.isCurrent(token)) return
    results.value = found
    if (found.length === 0) searchMessage.value = 'location.searchNoResults'
  } catch {
    if (searchGuard.isCurrent(token)) searchMessage.value = 'error.geocodeUnavailable'
  } finally {
    if (searchGuard.isCurrent(token)) searching.value = false
  }
}

function chooseResult(result: PlaceSearchResult) {
  results.value = []
  mapRef.value?.leafletObject?.setView([result.lat, result.lng], FOCUS_ZOOM, { animate: false })
  startPick(result.lat, result.lng)
}

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) cancelPending()
  }
)

onMounted(() => {
  loadCountries()
  loadCities()
})

onBeforeUnmount(() => {
  cancelPending()
  searchGuard.beginReplace()
  mapRef.value?.leafletObject?.off('click')
})
</script>

<template>
  <div class="space-y-3">
    <template v-if="showMap">
      <div class="space-y-1">
        <div class="flex gap-2">
          <Input
            :id="`${baseId}-search`"
            v-model="query"
            type="text"
            autocomplete="off"
            :placeholder="t('location.searchPlaceholder')"
            :aria-label="t('location.searchPlaceholder')"
            :disabled="disabled"
            @input="onQueryInput"
            @keydown.enter.prevent="runSearch"
          />
          <Button
            type="button"
            variant="outline"
            :disabled="disabled || searching || !query.trim()"
            @click="runSearch"
          >
            <Search class="h-4 w-4 mr-2" aria-hidden="true" />
            {{ t('location.search') }}
          </Button>
        </div>
        <ul
          v-if="results.length"
          class="max-h-40 overflow-y-auto rounded-md border border-border bg-popover text-popover-foreground"
        >
          <li v-for="(result, index) in results" :key="index">
            <button
              type="button"
              class="w-full px-3 py-1.5 text-left text-xs hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:outline-none"
              @click="chooseResult(result)"
            >
              {{ result.displayName }}
            </button>
          </li>
        </ul>
        <p role="status" class="text-xs text-muted-foreground empty:hidden">
          {{ searching ? t('common.loading') : searchMessage ? t(searchMessage) : '' }}
        </p>
      </div>

      <div
        :class="[
          'overflow-hidden rounded-lg border border-border bg-background',
          standalone ? '' : 'border-0 rounded-b-lg'
        ]"
      >
        <div class="h-56 relative">
          <LMap
            ref="mapRef"
            :use-global-leaflet="true"
            :center="mapCenter"
            :zoom="MAP_ZOOM"
            :class="['h-full w-full', standalone ? 'rounded-lg' : 'rounded-b-lg']"
            :options="mapOptions"
            @ready="onMapReady"
          >
            <LTileLayer
              :key="tileLayerUrl"
              :url="tileLayerUrl"
              :attribution="tileLayerAttribution"
            />
            <LMarker
              v-if="markerLatLng"
              :key="markerLatLng.join(',')"
              :lat-lng="markerLatLng"
            />
            <LMarker
              v-if="pending"
              ref="pendingMarkerRef"
              :lat-lng="[pending.lat, pending.lng]"
              :z-index-offset="1000"
              @add="openPendingPopup"
            >
              <LPopup :options="{ closeButton: true }">
                <div
                  class="w-52 rounded bg-background px-2 py-1.5 shadow-sm"
                  @click.stop
                >
                  <p class="text-[11px] font-medium text-foreground">{{ pending?.gridSquare }}</p>
                  <div role="status" class="text-[11px] text-muted-foreground break-words">
                    <span v-if="pending?.status === 'loading'">{{ t('common.loading') }}</span>
                    <span v-else-if="pending?.status === 'unavailable'" class="text-destructive">
                      {{ t('location.addressUnavailable') }}
                    </span>
                    <span v-else>{{ pendingAddress || '—' }}</span>
                  </div>
                  <Button
                    v-if="pending?.status === 'unavailable'"
                    type="button"
                    variant="outline"
                    size="sm"
                    class="h-6 w-full mt-1 text-[11px] px-1.5"
                    @click="retryPick"
                  >
                    {{ t('location.retry') }}
                  </Button>
                  <div class="flex gap-1 mt-1.5">
                    <Button type="button" variant="outline" size="sm" class="h-6 flex-1 text-[11px] px-1.5" @click="cancelPending">
                      {{ t('common.cancel') }}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      class="h-6 flex-1 text-[11px] px-1.5"
                      :disabled="pending?.status === 'loading'"
                      @click="confirmPending"
                    >
                      {{ t('common.confirm') }}
                    </Button>
                  </div>
                </div>
              </LPopup>
            </LMarker>
          </LMap>
          <div
            v-if="!markerLatLng && !pending"
            :class="[
              'absolute inset-x-0 bottom-0 z-10 flex items-center justify-center py-2 bg-background/80 backdrop-blur-sm text-center pointer-events-none',
              standalone ? 'rounded-b-lg' : ''
            ]"
          >
            <p class="text-xs font-medium text-muted-foreground px-4">
              {{ t('location.mapHint') }}
            </p>
          </div>
        </div>
        <MapSelectionSummary
          v-if="hasPoint"
          :district="value.district"
          :lat="value.lat"
          :lng="value.lng"
          :rounded-bottom="standalone"
        />
      </div>
    </template>

    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div :class="['space-y-1', showDistrict ? 'sm:col-span-2' : '']">
        <Label :for="`${baseId}-country`" class="text-xs text-muted-foreground">
          {{ t('location.country') }}
        </Label>
        <AutocompleteCombobox
          :id="`${baseId}-country`"
          strict
          :model-value="value.country"
          :options="countryNames"
          :placeholder="t('location.countryPlaceholder')"
          :disabled="disabled"
          @update:model-value="onCountryChange"
        />
      </div>

      <div class="space-y-1">
        <Label :for="`${baseId}-city`" class="text-xs text-muted-foreground">
          {{ t('form.city') }}
        </Label>
        <AutocompleteCombobox
          v-if="isTurkey"
          :id="`${baseId}-city`"
          strict
          :model-value="cityShown"
          :options="cities"
          :placeholder="t('form.cityPlaceholder')"
          :disabled="disabled"
          @update:model-value="onCityChange"
        />
        <Input
          v-else
          :id="`${baseId}-city`"
          type="text"
          maxlength="100"
          :model-value="value.city"
          :disabled="disabled"
          @update:model-value="onFreeCity"
        />
        <p v-if="isTurkey && unlistedCity" class="text-xs text-muted-foreground">
          {{ t('location.notInList', { value: unlistedCity }) }}
        </p>
      </div>

      <div v-if="showDistrict" class="space-y-1">
        <Label :for="`${baseId}-district`" class="text-xs text-muted-foreground">
          {{ t('form.district') }}
        </Label>
        <AutocompleteCombobox
          v-if="isTurkey"
          :id="`${baseId}-district`"
          strict
          :model-value="districtShown"
          :options="districtOptions"
          :placeholder="t('form.districtPlaceholder')"
          :disabled="disabled"
          @update:model-value="onDistrictChange"
        />
        <Input
          v-else
          :id="`${baseId}-district`"
          type="text"
          maxlength="100"
          :model-value="value.district"
          :disabled="disabled"
          @update:model-value="onFreeDistrict"
        />
        <p v-if="isTurkey && unlistedDistrict" class="text-xs text-muted-foreground">
          {{ t('location.notInList', { value: unlistedDistrict }) }}
        </p>
      </div>
    </div>

    <button
      v-if="canClear && !disabled"
      type="button"
      class="rounded-sm text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      @click="clearLocation"
    >
      {{ t('location.clear') }}
    </button>
  </div>
</template>
