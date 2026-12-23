<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { DialogContent, DialogDescription, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import { ChevronLeft, ChevronRight, ImageOff, Loader2, X } from 'lucide-vue-next'
import IconButton from './IconButton.vue'

/**
 * Full-screen image viewer (D46). Every image preview (certificate, equipment or observation photo)
 * opens here, at every width. Escape and the close button close it; with several images the arrows,
 * the keyboard arrow keys and a horizontal swipe move between them.
 *
 * The default slot replaces the plain `<img>` (for example a certificate with text drawn over it); it
 * is rendered inside a box sized to the current image's aspect ratio, so `w-full` content fits.
 * The `actions` slot adds toolbar buttons next to close (for example a download button); use the
 * `buttonClass` it passes for the white-on-black style.
 *
 * z-[950] keeps it above sheets (900); it is the one modal allowed on top of a sheet (D18).
 */
export interface ImageViewerImage {
  src: string
  alt: string
}

interface Props {
  open: boolean
  images: ImageViewerImage[]
  /** Index of the image shown; use `v-model:index` to follow navigation. */
  index?: number
  /** Visible title in the toolbar. Without it the current image's alt text names the dialog. */
  title?: string
  description?: string
  /** Shows a spinner instead of the image. */
  loading?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  index: 0,
  title: undefined,
  description: undefined,
  loading: false,
})

const emit = defineEmits<{
  'update:open': [open: boolean]
  'update:index': [index: number]
}>()

defineSlots<{
  default?: (props: { image: ImageViewerImage; index: number }) => unknown
  actions?: (props: { buttonClass: string }) => unknown
}>()

const { t } = useI18n()

const BUTTON_CLASS = 'text-white hover:bg-white/20 hover:text-white focus-visible:ring-white/60'

const currentIndex = ref(props.index)
watch(
  () => [props.index, props.open] as const,
  ([index]) => {
    currentIndex.value = index
  },
)

const count = computed(() => props.images.length)
const hasSeveral = computed(() => count.value > 1)
const current = computed<ImageViewerImage | null>(() => props.images[currentIndex.value] ?? props.images[0] ?? null)
const dialogTitle = computed(() => props.title || current.value?.alt || t('common.image'))

function go(step: number) {
  if (!hasSeveral.value) return
  currentIndex.value = (currentIndex.value + step + count.value) % count.value
  emit('update:index', currentIndex.value)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'ArrowLeft') {
    event.preventDefault()
    go(-1)
  } else if (event.key === 'ArrowRight') {
    event.preventDefault()
    go(1)
  }
}

// Swipe: a mostly horizontal pointer move longer than the threshold changes the image.
const SWIPE_THRESHOLD = 50
let swipeStart: { x: number; y: number } | null = null

function onPointerDown(event: PointerEvent) {
  swipeStart = { x: event.clientX, y: event.clientY }
}

function onPointerUp(event: PointerEvent) {
  if (!swipeStart) return
  const dx = event.clientX - swipeStart.x
  const dy = event.clientY - swipeStart.y
  swipeStart = null
  if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) < Math.abs(dy)) return
  go(dx < 0 ? 1 : -1)
}

function onPointerCancel() {
  swipeStart = null
}

// Natural size of the current image, to size the box that holds slot content.
const stageRef = shallowRef<HTMLElement | null>(null)
const stageWidth = ref(0)
const stageHeight = ref(0)
let stageObserver: ResizeObserver | null = null

watch(stageRef, (el) => {
  stageObserver?.disconnect()
  stageObserver = null
  if (!el) return
  stageObserver = new ResizeObserver(([entry]) => {
    stageWidth.value = entry?.contentRect.width ?? 0
    stageHeight.value = entry?.contentRect.height ?? 0
  })
  stageObserver.observe(el)
})
onBeforeUnmount(() => stageObserver?.disconnect())
const natural = ref<{ width: number; height: number } | null>(null)
const failed = ref(false)

watch(
  () => (props.open ? current.value?.src : undefined),
  (src) => {
    natural.value = null
    failed.value = false
    if (!src) return
    const img = new Image()
    img.onload = () => {
      if (current.value?.src === src) natural.value = { width: img.naturalWidth, height: img.naturalHeight }
    }
    img.onerror = () => {
      if (current.value?.src === src) failed.value = true
    }
    img.src = src
  },
  { immediate: true },
)

const boxStyle = computed(() => {
  const size = natural.value
  if (!size || !size.width || !size.height || !stageWidth.value || !stageHeight.value) return undefined
  const scale = Math.min(stageWidth.value / size.width, stageHeight.value / size.height)
  return { width: `${Math.floor(size.width * scale)}px`, height: `${Math.floor(size.height * scale)}px` }
})

function close() {
  emit('update:open', false)
}

// Focus the dialog itself on open, not its first tabbable control (the close button). Focusing the
// button opens its tooltip, which is a higher layer, so the first Escape would only close the tooltip.
function onOpenAutoFocus(event: Event) {
  event.preventDefault()
  const target = event.target
  if (target instanceof HTMLElement) target.focus()
}
</script>

<template>
  <DialogRoot :open="props.open" @update:open="(value) => !value && close()">
    <DialogPortal>
      <DialogContent
        v-bind="props.description ? {} : { 'aria-describedby': undefined }"
        class="fixed inset-0 z-[950] flex flex-col bg-black/90 text-white outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
        @keydown="onKeydown"
        @open-auto-focus="onOpenAutoFocus"
      >
        <div class="flex items-start gap-2 p-2 sm:p-4">
          <div class="min-w-0 flex-1 px-2 pt-1.5">
            <DialogTitle :class="props.title ? 'truncate text-sm font-medium' : 'sr-only'">
              {{ dialogTitle }}
            </DialogTitle>
            <DialogDescription v-if="props.description" class="truncate text-xs text-white/70">
              {{ props.description }}
            </DialogDescription>
          </div>
          <span v-if="hasSeveral" class="pt-2 text-sm tabular-nums text-white/70" aria-live="polite">
            {{ currentIndex + 1 }} / {{ count }}
          </span>
          <slot name="actions" :button-class="BUTTON_CLASS" />
          <IconButton :label="t('common.close')" size="icon" :class="BUTTON_CLASS" @click="close">
            <X class="size-5" />
          </IconButton>
        </div>

        <div class="relative min-h-0 flex-1 px-2 pb-2 sm:px-16 sm:pb-4">
          <div
            ref="stageRef"
            class="flex size-full touch-pan-y items-center justify-center select-none"
            @pointerdown="onPointerDown"
            @pointerup="onPointerUp"
            @pointercancel="onPointerCancel"
          >
            <Loader2 v-if="props.loading" class="size-8 animate-spin text-white/70" :aria-label="t('common.loading')" />
            <div v-else-if="!current || failed" class="flex flex-col items-center gap-3 text-white/70">
              <ImageOff class="size-12" aria-hidden="true" />
              <p class="text-sm">{{ t('common.imageUnavailable') }}</p>
            </div>
            <div v-else :style="boxStyle" :class="boxStyle ? 'relative' : 'relative size-full'">
              <slot :image="current" :index="currentIndex">
                <img
                  :src="current.src"
                  :alt="current.alt"
                  class="size-full object-contain"
                  draggable="false"
                />
              </slot>
            </div>
          </div>

          <template v-if="hasSeveral && !props.loading">
            <IconButton
              :label="t('common.previousImage')"
              size="icon-lg"
              :class="`absolute left-2 top-1/2 -translate-y-1/2 bg-black/40 ${BUTTON_CLASS}`"
              @click="go(-1)"
            >
              <ChevronLeft class="size-6" />
            </IconButton>
            <IconButton
              :label="t('common.nextImage')"
              size="icon-lg"
              :class="`absolute right-2 top-1/2 -translate-y-1/2 bg-black/40 ${BUTTON_CLASS}`"
              @click="go(1)"
            >
              <ChevronRight class="size-6" />
            </IconButton>
          </template>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
