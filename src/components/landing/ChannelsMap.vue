<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import MapInfoButton from '@/components/shared/MapInfoButton.vue'
import { loadProvinces, MAP_HEIGHT, MAP_WIDTH, project, stationViewBox, type Province } from './turkeyMap'
import type { LandingChannelView } from '@/composables/useLandingChannels'

const props = defineProps<{ stations: LandingChannelView[]; selectedId: string | number | null }>()
const emit = defineEmits<{ pick: [id: string | number] }>()

const { t } = useI18n()

/** Markers closer than this (in rem) share one label (D128). */
const LABEL_GAP_REM = 2.5

const root = shallowRef<HTMLElement | null>(null)
const size = ref({ width: 0, height: 0 })
const provinces = shallowRef<Province[]>([])

const located = computed(() =>
  props.stations.flatMap((station) =>
    station.latitude != null && station.longitude != null
      ? [{ station, lat: station.latitude, lon: station.longitude }]
      : [],
  ),
)

/** The D128 box, moved inside the map when it reaches past an edge. */
const box = computed(() => {
  const { x, y, w, h } = stationViewBox(located.value)
  return { x: Math.min(Math.max(x, 0), MAP_WIDTH - w), y: Math.min(Math.max(y, 0), MAP_HEIGHT - h), w, h }
})

/** Screen positions, following the SVG's default `xMidYMid meet` fit. */
const markers = computed(() => {
  const { width, height } = size.value
  if (!width || !height) return []
  const { x, y, w, h } = box.value
  const scale = Math.min(width / w, height / h)
  const left = (width - w * scale) / 2
  const top = (height - h * scale) / 2
  const gap = LABEL_GAP_REM * parseFloat(getComputedStyle(document.documentElement).fontSize)
  const points = located.value.map(({ station, lat, lon }) => {
    const point = project(lon, lat)
    return { station, left: left + (point.x - x) * scale, top: top + (point.y - y) * scale }
  })
  return points.map((point, index) => ({
    ...point,
    labelled: points.slice(0, index).every((other) => Math.hypot(point.left - other.left, point.top - other.top) >= gap),
  }))
})

let observer: ResizeObserver | null = null

onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    if (entry) size.value = { width: entry.contentRect.width, height: entry.contentRect.height }
  })
  observer.observe(root.value!)
  // The borders are decoration: without them the markers still show.
  loadProvinces().then(
    (loaded) => (provinces.value = loaded),
    () => {},
  )
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div ref="root" class="lp-map" role="group" :aria-label="t('landing.channels.mapName')">
    <div class="lp-topo" aria-hidden="true" />
    <svg class="lp-borders" :viewBox="`${box.x} ${box.y} ${box.w} ${box.h}`" aria-hidden="true">
      <path v-for="province in provinces" :key="province.name" :d="province.d" />
    </svg>
    <button
      v-for="marker in markers"
      :key="marker.station.id"
      type="button"
      class="lp-st"
      :class="{ 'lp-hit': marker.station.id === selectedId }"
      :style="{ left: `${marker.left}px`, top: `${marker.top}px` }"
      :aria-label="marker.station.name"
      :aria-pressed="marker.station.id === selectedId"
      @click="emit('pick', marker.station.id)"
    >
      <svg class="lp-sym" aria-hidden="true"><use :href="`#lp-sym-${marker.station.kind}`" /></svg>
      <span v-if="marker.labelled" class="lp-st-label" aria-hidden="true">{{ marker.station.name }}</span>
    </button>
    <MapInfoButton class="lp-src lp-src-btn" />
  </div>
</template>
