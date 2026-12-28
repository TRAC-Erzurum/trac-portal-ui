<script setup lang="ts">
/**
 * Replaces Leaflet's attribution control. Place inside `<LMap>` and create the map with
 * `attributionControl: false`.
 */
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useEventListener, useTimeoutFn } from '@vueuse/core'
import L from 'leaflet'
import MapInfoButton from './MapInfoButton.vue'

const props = withDefaults(
  defineProps<{
    tileUrl: string
    /** Label layer drawn over the base layer */
    labelsUrl?: string
    position?: 'bottom-right' | 'bottom-left' | 'top-right'
  }>(),
  { labelsUrl: undefined, position: 'bottom-right' },
)

const CARTO_CREDIT = '© CARTO'
const isCarto = (url?: string) => !!url?.includes('cartocdn.com')

function baseCredit(url: string): string {
  if (isCarto(url)) return `© OpenStreetMap ${CARTO_CREDIT}`
  if (url.includes('arcgisonline.com')) {
    return 'Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community'
  }
  if (url.includes('opentopomap.org')) return '© OpenStreetMap, SRTM | © OpenTopoMap (CC-BY-SA)'
  return '© OpenStreetMap'
}

const hasCarto = computed(() => isCarto(props.tileUrl) || isCarto(props.labelsUrl))
const credit = computed(() => {
  const base = baseCredit(props.tileUrl)
  return hasCarto.value && !isCarto(props.tileUrl) ? `${base} | ${CARTO_CREDIT}` : base
})

const expanded = ref(true)
const timer = useTimeoutFn(() => (expanded.value = false), 5000)

function collapse() {
  timer.stop()
  expanded.value = false
}

watch(
  () => [props.tileUrl, props.labelsUrl],
  () => {
    expanded.value = true
    timer.start()
  },
)

const root = useTemplateRef<HTMLElement>('root')
const container = ref<HTMLElement | null>(null)

onMounted(() => {
  if (!root.value) return
  L.DomEvent.disableClickPropagation(root.value)
  container.value = root.value.parentElement
})

function onInteraction(event: Event) {
  if (!root.value?.contains(event.target as Node)) collapse()
}

useEventListener(container, ['pointerdown', 'wheel', 'keydown'], onInteraction, {
  capture: true,
  passive: true,
})
</script>

<template>
  <div
    ref="root"
    class="pointer-events-none absolute z-[1000] flex max-w-[calc(100%-0.75rem)] items-center gap-1 text-3xs text-foreground"
    :class="{
      'right-1.5 bottom-1.5': position === 'bottom-right',
      'bottom-1.5 left-1.5': position === 'bottom-left',
      'top-1.5 right-1.5': position === 'top-right',
    }"
  >
    <span v-if="expanded" class="rounded bg-background/85 px-1.5 py-0.5">{{ credit }}</span>
    <span v-else-if="hasCarto" class="rounded bg-background/85 px-1.5 py-0.5">{{ CARTO_CREDIT }}</span>
    <MapInfoButton
      class="pointer-events-auto grid size-5 shrink-0 place-items-center rounded-full border bg-background font-mono text-xs font-bold text-foreground! italic shadow-sm"
    />
  </div>
</template>
