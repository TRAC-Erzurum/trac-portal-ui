<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useElementBounding, useWindowSize } from '@vueuse/core'
import { Maximize, Minus, Plus } from 'lucide-vue-next'
import CertificateFilledPreview from '@/components/certificates/CertificateFilledPreview.vue'
import type { CertificateValues } from '@/components/certificates/certificate-fields'
import { IconButton } from '@/components/shared'
import { Button } from '@/components/ui/button'
import type { Box, EditorElement, ResizeHandle } from './editor-types'
import { clamp } from './snapping'
import { useEditorGestures } from './useEditorGestures'

const MAX_ZOOM = 8
/** Room around the image at "fit", so that handles on the page edges stay reachable. */
const PADDING = 32

const props = defineProps<{
  imagePath: string
  elements: EditorElement[]
  placeholders: CertificateValues
  selectedUid: number | null
  preview: boolean
  snap: boolean
  /** Height covering the bottom of the window (the phone sheet). */
  inset: number
}>()

const emit = defineEmits<{
  select: [uid: number | null]
  change: [uid: number, box: Box, first: boolean]
}>()

const { t } = useI18n()

const viewport = useTemplateRef<HTMLElement>('viewport')
const { width: viewWidth, height: viewHeight, bottom: viewBottom } = useElementBounding(viewport)
const { height: windowHeight } = useWindowSize()

const natural = ref<{ width: number; height: number } | null>(null)
const zoom = ref(1)
const pan = ref({ x: 0, y: 0 })

const covered = computed(() =>
  props.inset ? Math.max(0, viewBottom.value - (windowHeight.value - props.inset)) : 0,
)

const stage = computed(() => {
  const availableWidth = Math.max(0, viewWidth.value - PADDING * 2)
  const availableHeight = Math.max(0, viewHeight.value - PADDING * 2)
  if (!natural.value) return { width: availableWidth, height: 0 }
  const fit = Math.min(availableWidth / natural.value.width, availableHeight / natural.value.height)
  return { width: natural.value.width * fit * zoom.value, height: natural.value.height * fit * zoom.value }
})

const stagePosition = computed(() => ({
  left: (viewWidth.value - stage.value.width) / 2 + pan.value.x,
  top: (viewHeight.value - stage.value.height) / 2 + pan.value.y,
}))

function setPan(next: { x: number; y: number }) {
  const overX = Math.max(0, (stage.value.width - viewWidth.value) / 2 + PADDING)
  const overY = Math.max(0, (stage.value.height - viewHeight.value) / 2 + PADDING)
  // At "fit" the image is fully visible; there is nothing to pan to.
  const limitX = zoom.value > 1 ? overX : 0
  const limitY = zoom.value > 1 ? overY : 0
  pan.value = {
    x: clamp(next.x, -limitX, limitX),
    y: clamp(next.y, -limitY - covered.value, limitY),
  }
}

function setZoom(next: number) {
  const value = clamp(next, 1, MAX_ZOOM)
  const ratio = value / zoom.value
  zoom.value = value
  setPan({ x: pan.value.x * ratio, y: pan.value.y * ratio })
}

function fitView() {
  zoom.value = 1
  pan.value = { x: 0, y: 0 }
  revealSelection()
}

/** Keeps the selected element above the phone sheet (D228). */
function revealSelection() {
  const element = props.elements.find((el) => el.uid === props.selectedUid)
  if (!covered.value || !element) return
  const top = stagePosition.value.top + (element.y / 100) * stage.value.height
  const bottom = top + (element.boxHeight / 100) * stage.value.height
  const visible = viewHeight.value - covered.value
  if (bottom + 12 > visible) setPan({ x: pan.value.x, y: pan.value.y - (bottom + 12 - visible) })
  else if (top < 12) setPan({ x: pan.value.x, y: pan.value.y + 12 - top })
}

watch([viewWidth, viewHeight, covered], () => setPan(pan.value), { flush: 'post' })
watch([covered, () => props.selectedUid], revealSelection, { flush: 'post' })
watch(() => props.imagePath, () => {
  zoom.value = 1
  pan.value = { x: 0, y: 0 }
})

const { guides, onPointerDown, onPointerMove, onPointerUp } = useEditorGestures({
  viewport,
  elements: () => props.elements,
  selectedUid: () => props.selectedUid,
  readonly: () => props.preview,
  snap: () => props.snap,
  stageSize: () => stage.value,
  canPan: () => zoom.value > 1 || covered.value > 0,
  pan: () => pan.value,
  setPan,
  zoom: () => zoom.value,
  setZoom,
  select: (uid) => emit('select', uid),
  change: (uid, box, first) => emit('change', uid, box, first),
})

function onWheel(event: WheelEvent) {
  if (event.ctrlKey || event.metaKey) setZoom(zoom.value * Math.exp(-event.deltaY / 300))
  else setPan({ x: pan.value.x - event.deltaX, y: pan.value.y - event.deltaY })
}

const selected = computed(() => props.elements.find((el) => el.uid === props.selectedUid) ?? null)

const boxStyle = (box: Box) => ({
  left: `${box.x}%`,
  top: `${box.y}%`,
  width: `${box.boxWidth}%`,
  height: `${box.boxHeight}%`,
})

function elementName(el: EditorElement): string {
  if (el.type === 'placeholder' && el.placeholderKey) return t(`certificates.placeholders.${el.placeholderKey}`)
  return el.content?.trim() || t('certificates.editor.text')
}

// Fine pointers: a 16px hit area centred on the point. Coarse pointers: 44px, outside the box.
const HANDLES: { key: ResizeHandle; fx: number; fy: number; class: string }[] = [
  { key: 'nw', fx: 0, fy: 0, class: 'cursor-nwse-resize pointer-coarse:-translate-x-10 pointer-coarse:-translate-y-10' },
  { key: 'n', fx: 0.5, fy: 0, class: 'cursor-ns-resize pointer-coarse:-translate-y-10' },
  { key: 'ne', fx: 1, fy: 0, class: 'cursor-nesw-resize pointer-coarse:-translate-x-1 pointer-coarse:-translate-y-10' },
  { key: 'e', fx: 1, fy: 0.5, class: 'cursor-ew-resize pointer-coarse:-translate-x-1' },
  { key: 'se', fx: 1, fy: 1, class: 'cursor-nwse-resize pointer-coarse:-translate-x-1 pointer-coarse:-translate-y-1' },
  { key: 's', fx: 0.5, fy: 1, class: 'cursor-ns-resize pointer-coarse:-translate-y-1' },
  { key: 'sw', fx: 0, fy: 1, class: 'cursor-nesw-resize pointer-coarse:-translate-x-10 pointer-coarse:-translate-y-1' },
  { key: 'w', fx: 0, fy: 0.5, class: 'cursor-ew-resize pointer-coarse:-translate-x-10' },
]

const handlePoints = computed(() => {
  const box = selected.value
  if (!box) return []
  return HANDLES.map((handle) => ({
    ...handle,
    style: { left: `${box.x + box.boxWidth * handle.fx}%`, top: `${box.y + box.boxHeight * handle.fy}%` },
  }))
})
</script>

<template>
  <div class="relative min-h-0 min-w-0 flex-1 bg-muted">
    <div
      ref="viewport"
      tabindex="-1"
      :aria-label="t('certificates.editor.background')"
      role="group"
      class="absolute inset-0 touch-none select-none overflow-hidden outline-none"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @wheel.prevent="onWheel"
      @dragstart.prevent
    >
      <div
        class="absolute"
        :style="{ left: `${stagePosition.left}px`, top: `${stagePosition.top}px`, width: `${stage.width}px` }"
      >
        <CertificateFilledPreview
          :image-path="imagePath"
          :elements="elements"
          :placeholders="placeholders"
          @image-load="natural = $event"
        >
          <div v-if="!preview" class="pointer-events-auto absolute inset-0">
            <!-- Enlarged touch targets, below every real box so that neighbours keep their own area. -->
            <div
              v-for="el in elements"
              :key="`hit-${el.uid}`"
              class="absolute"
              :class="el.uid === selectedUid ? 'z-10' : 'z-0'"
              :style="boxStyle(el)"
            >
              <span
                :data-uid="el.uid"
                class="absolute top-1/2 left-1/2 size-full -translate-x-1/2 -translate-y-1/2 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              />
            </div>
            <div
              v-for="el in elements"
              :key="el.uid"
              :data-uid="el.uid"
              role="button"
              tabindex="0"
              :aria-label="elementName(el)"
              :aria-pressed="el.uid === selectedUid"
              class="absolute cursor-move border outline-1 outline-white/70 focus-visible:outline-2 focus-visible:outline-ring"
              :class="el.uid === selectedUid
                ? 'z-30 border-primary bg-primary/10'
                : 'z-20 border-dashed border-black/50'"
              :style="boxStyle(el)"
              @focus="emit('select', el.uid)"
              @keydown.enter.prevent="emit('select', el.uid)"
              @keydown.space.prevent="emit('select', el.uid)"
            />

            <template v-if="selected">
              <span
                v-for="handle in handlePoints"
                :key="handle.key"
                :data-handle="handle.key"
                class="absolute z-40 size-4 -translate-x-1/2 -translate-y-1/2 pointer-coarse:z-10 pointer-coarse:size-11"
                :class="handle.class"
                :style="handle.style"
              />
              <span
                v-for="handle in handlePoints"
                :key="`dot-${handle.key}`"
                class="pointer-events-none absolute z-50 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-white"
                :style="handle.style"
              />
            </template>

            <span
              v-for="line in guides.x"
              :key="`gx-${line}`"
              class="pointer-events-none absolute inset-y-0 z-50 w-px bg-primary"
              :style="{ left: `${line}%` }"
            />
            <span
              v-for="line in guides.y"
              :key="`gy-${line}`"
              class="pointer-events-none absolute inset-x-0 z-50 h-px bg-primary"
              :style="{ top: `${line}%` }"
            />
          </div>
        </CertificateFilledPreview>
      </div>
    </div>

    <div class="absolute top-2 right-2 hidden items-center gap-1 md:flex">
      <IconButton variant="outline" :label="t('certificates.editor.zoomOut')" @click="setZoom(zoom / 1.25)">
        <Minus />
      </IconButton>
      <IconButton variant="outline" :label="t('certificates.editor.zoomIn')" @click="setZoom(zoom * 1.25)">
        <Plus />
      </IconButton>
      <Button variant="outline" size="sm" @click="fitView">
        <Maximize />
        {{ t('certificates.editor.zoomFit') }}
      </Button>
    </div>
  </div>
</template>
