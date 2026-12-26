<script setup lang="ts">
import { computed, ref } from 'vue'
import { loadProvinces, MAP_HEIGHT, MAP_WIDTH, type Province } from '@/components/landing/turkeyMap'
import type { NetReportProvinceCount } from '@/lib/netReport/model'

const props = withDefaults(defineProps<{
  counts?: readonly NetReportProvinceCount[]
  width?: number
  labels?: boolean
}>(), {
  counts: () => [],
  width: 905,
  labels: true,
})

const provinces = ref<Province[]>([])
const available = ref(false)
const completed = ref(false)

/** Resolves when geometry has loaded or failed; failures resolve silently with no map. */
const loadedPromise = loadProvinces().then((loaded) => {
  provinces.value = loaded
  available.value = true
}).catch(() => {
  provinces.value = []
  available.value = false
}).finally(() => {
  completed.value = true
})

const countByName = computed(() => new Map(props.counts.map((entry) => [entry.name, entry.count])))
const maxCount = computed(() => Math.max(0, ...props.counts.map((entry) => entry.count)))
const topThree = computed(() => props.counts.slice(0, 3))

function pathCenter(path: string): { x: number; y: number } | null {
  const values = [...path.matchAll(/-?\d+(?:\.\d+)?/g)].map((match) => Number(match[0]))
  if (values.length < 4) return null
  const xs = values.filter((_value, index) => index % 2 === 0)
  const ys = values.filter((_value, index) => index % 2 === 1)
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
}

const labelsToRender = computed(() => {
  if (!props.labels) return []
  const placed: Array<{ x: number; y: number; width: number; height: number; text: string }> = []
  for (const entry of topThree.value) {
    const province = provinces.value.find((item) => item.name === entry.name)
    const center = province ? pathCenter(province.d) : null
    if (!center) continue
    const text = `${entry.name} ${entry.count}`
    const width = text.length * 7
    const box = { x: center.x - width / 2, y: center.y - 7, width, height: 14, text }
    const overlaps = placed.some((other) => box.x < other.x + other.width && box.x + box.width > other.x && box.y < other.y + other.height && box.y + box.height > other.y)
    if (!overlaps) placed.push(box)
  }
  return placed
})

defineExpose({ loadedPromise, get loaded() { return completed.value }, get available() { return available.value } })
</script>

<template>
  <svg
    v-if="available"
    class="report-map"
    :viewBox="`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`"
    :width="width"
    :height="width * MAP_HEIGHT / MAP_WIDTH"
    role="img"
    aria-hidden="true"
  >
    <path
      v-for="province in provinces"
      :key="province.name"
      :d="province.d"
      :fill="countByName.has(province.name) ? '#34472e' : '#e2d9bd'"
      :fill-opacity="countByName.has(province.name) && maxCount ? 0.55 + 0.45 * (countByName.get(province.name)! / maxCount) : 1"
      stroke="#fbf8f0"
      stroke-width="1.2"
    />
    <text
      v-for="label in labelsToRender"
      :key="label.text"
      :x="label.x + label.width / 2"
      :y="label.y + label.height"
      text-anchor="middle"
      font-family="Barlow Semi Condensed, sans-serif"
      font-size="13"
      font-weight="600"
      fill="#1d201c"
      stroke="#fbf8f0"
      stroke-width="4"
      stroke-linejoin="round"
      paint-order="stroke"
    >{{ label.text }}</text>
  </svg>
</template>
