<script setup lang="ts">
/** The station box of wide screens: a Leaflet popup next to the marker it is about. */
import { onUnmounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { X } from 'lucide-vue-next'
import L, { type Map as LeafletMap } from 'leaflet'
import IconButton from '@/components/shared/IconButton.vue'

const props = defineProps<{
  map: LeafletMap
  /** What the box is open for; a new object opens it again. `null`: closed. */
  target: object | null
  position: [number, number] | null
  title: string
  /** Lowest edge of what covers the top of the map, in viewport pixels. */
  coveredTop: () => number
}>()
const emit = defineEmits<{ close: [] }>()

defineSlots<{
  /** Replaces the plain title. */
  heading?: () => unknown
  default?: () => unknown
}>()

const { t } = useI18n()

const element = document.createElement('div')
const popup = L.popup({
  content: element,
  closeButton: false,
  className: 'aprs-popup',
  offset: [0, -14],
  minWidth: 272,
  maxWidth: 272,
})
let shown: object | null = null
// Closed by the map (a click elsewhere, another popup), not by the watcher below.
popup.on('remove', () => { if (shown) emit('close') })

// After the DOM update, so that the popup is measured with its content.
watch(
  [() => props.target, () => props.position?.join()],
  () => {
    const { target, position } = props
    if (!target || !position) {
      shown = null
      popup.remove()
      return
    }
    if (target === shown && popup.isOpen()) {
      popup.setLatLng(position)
      return
    }
    shown = target
    // Pan once to bring the box into view; later updates must not move the map.
    popup.options.autoPan = true
    const top = props.coveredTop() - props.map.getContainer().getBoundingClientRect().top
    popup.options.autoPanPaddingTopLeft = [16, Math.max(0, top) + 8]
    popup.options.autoPanPaddingBottomRight = [16, 24]
    popup.setLatLng(position).openOn(props.map)
    popup.options.autoPan = false
  },
  { flush: 'post', immediate: true },
)

onUnmounted(() => {
  shown = null
  popup.remove()
})
</script>

<template>
  <Teleport :to="element">
    <!-- A button that removes the box leaves its click target detached, so Leaflet no longer sees it came
         from a popup and would select a locator. The click has to stop here. -->
    <section v-if="props.target && props.position" class="w-68 p-3" :aria-label="props.title" @click.stop>
      <div class="mb-2 flex items-start justify-between gap-2">
        <slot name="heading">
          <h2 class="truncate font-mono text-sm font-semibold">{{ props.title }}</h2>
        </slot>
        <IconButton :label="t('common.close')" size="icon-xs" @click="emit('close')">
          <X class="size-4" aria-hidden="true" />
        </IconButton>
      </div>
      <slot />
    </section>
  </Teleport>
</template>

<style>
.aprs-popup.leaflet-popup {
  opacity: 1 !important;
}
.aprs-popup .leaflet-popup-content-wrapper {
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--popover);
  color: var(--popover-foreground);
  padding: 0;
}
.aprs-popup .leaflet-popup-content {
  margin: 0 !important;
}
.aprs-popup .leaflet-popup-content p {
  margin: 0;
}
.aprs-popup .leaflet-popup-tip {
  border: 1px solid var(--border);
  background: var(--popover);
}
</style>
