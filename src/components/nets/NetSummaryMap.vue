<script setup lang="ts">
import { onUnmounted, shallowRef, watch } from 'vue'
import L from 'leaflet'
import type { Map as LeafletMap } from 'leaflet'
import { LMap, LTileLayer } from '@vue-leaflet/vue-leaflet'
import 'leaflet/dist/leaflet.css'

/** One numbered marker per district; the viewer's is highlighted. */
export interface DistrictGroup {
  label: string
  lat: number
  lng: number
  count: number
  mine: boolean
}

const props = defineProps<{
  groups: DistrictGroup[]
  tileUrl: string
  attribution?: string
}>()

const map = shallowRef<LeafletMap | null>(null)
const markers = L.layerGroup()

function draw() {
  const target = map.value
  if (!target) return
  markers.clearLayers()
  for (const group of props.groups) {
    const tone = group.mine
      ? 'bg-primary text-primary-foreground border-background'
      : 'bg-card text-foreground border-foreground/40'
    const title = `${group.label}: ${group.count}`
    L.marker([group.lat, group.lng], {
      title,
      zIndexOffset: group.mine ? 1000 : 0,
      icon: L.divIcon({
        className: 'net-summary-marker',
        html: `<span class="flex size-7 items-center justify-center rounded-full border-2 text-xs font-semibold tabular-nums ${tone}">${group.count}</span>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      }),
    }).addTo(markers)
  }
  markers.addTo(target)
  if (props.groups.length) {
    target.fitBounds(L.latLngBounds(props.groups.map((g) => [g.lat, g.lng])), { padding: [24, 24], maxZoom: 10 })
  }
}

function onReady(leafletMap: LeafletMap) {
  map.value = leafletMap
  draw()
}

watch(() => props.groups, draw)
onUnmounted(() => markers.clearLayers())
</script>

<template>
  <div class="relative isolate z-0 h-64 overflow-hidden rounded-lg border bg-muted/30 lg:h-full lg:min-h-64">
    <LMap :use-global-leaflet="true" :center="[39, 35]" :zoom="5" class="size-full" @ready="onReady">
      <LTileLayer :url="props.tileUrl" :attribution="props.attribution" />
    </LMap>
  </div>
</template>
