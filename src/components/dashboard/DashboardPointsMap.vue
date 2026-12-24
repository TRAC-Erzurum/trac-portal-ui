<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import L from 'leaflet'
import type { Map as LeafletMap } from 'leaflet'
import { LCircleMarker, LMap, LTileLayer, LTooltip } from '@vue-leaflet/vue-leaflet'
import 'leaflet/dist/leaflet.css'
import { useTokenColor } from '@/composables'
import { withCartoApiKey } from '@/lib/carto'
import type { LatLng } from '@/lib/maidenhead'
import { useThemeStore } from '@/stores/theme'

/** Small static map: neutral markers and, in the primary colour, the viewer's own point. */
const props = defineProps<{
  points: { id: string; label: string; at: LatLng }[]
  own: LatLng | null
}>()

const themeStore = useThemeStore()
const color = useTokenColor()
const map = ref<LeafletMap | null>(null)

const tileUrl = computed(() =>
  themeStore.effectiveTheme === 'dark'
    ? withCartoApiKey('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png')
    : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
)

const options = {
  dragging: false,
  scrollWheelZoom: false,
  doubleClickZoom: false,
  touchZoom: false,
  zoomControl: false,
  boxZoom: false,
  keyboard: false,
}

function fit() {
  const all = [...props.points.map((p) => p.at), ...(props.own ? [props.own] : [])]
  if (!map.value || !all.length) return
  map.value.invalidateSize()
  map.value.fitBounds(L.latLngBounds(all), { padding: [30, 30], maxZoom: 9 })
}

function onReady(instance: LeafletMap) {
  map.value = instance
  fit()
}

watch(() => [props.points, props.own], fit)
</script>

<template>
  <div class="relative z-0 h-52 overflow-hidden rounded-lg border">
    <LMap
      class="size-full"
      :use-global-leaflet="true"
      :center="props.points[0]?.at ?? [39, 35.2]"
      :zoom="6"
      :options="options"
      @ready="onReady"
    >
      <LTileLayer :url="tileUrl" attribution="© OpenStreetMap © CARTO" />
      <LCircleMarker
        v-for="point in props.points"
        :key="point.id"
        :lat-lng="point.at"
        :radius="7"
        :color="color('muted-foreground')"
        :fill-color="color('muted-foreground')"
        :fill-opacity="0.7"
      >
        <LTooltip>{{ point.label }}</LTooltip>
      </LCircleMarker>
      <LCircleMarker
        v-if="props.own"
        :lat-lng="props.own"
        :radius="7"
        :color="color('primary')"
        :fill-color="color('primary')"
        :fill-opacity="1"
      />
    </LMap>
  </div>
</template>
