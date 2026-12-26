<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { certificateFontFamily, loadCertificateFonts } from '@/components/certificates/certificate-fonts'
import type { CertificateValues } from '@/components/certificates/certificate-fields'
import {
  normalizeCertificateTemplateElement,
  type CertificateTemplateElement,
} from '@/components/certificates/certificate-template-defaults'
import { layoutCertificateText } from '@/components/certificates/certificate-text-fit'
import { getUploadedFileUrl } from '@/composables'

const props = withDefaults(
  defineProps<{
    imagePath: string
    elements: CertificateTemplateElement[]
    placeholders: CertificateValues
    /** Optional: max height in px; the width shrinks with it, the image is never cropped. */
    maxHeight?: number
  }>(),
  { maxHeight: undefined },
)

const emit = defineEmits<{
  /** Natural size of the background image, in pixels. */
  'image-load': [size: { width: number; height: number }]
}>()

const slots = defineSlots<{
  /** Overlay exactly over the image; position children in % of it. */
  default?: () => unknown
}>()

const imageUrl = computed(() => getUploadedFileUrl(props.imagePath))
const size = ref<{ width: number; height: number } | null>(null)
watch(imageUrl, () => (size.value = null))

function onImageLoad(event: Event) {
  const image = event.target as HTMLImageElement
  if (!image.naturalWidth || !image.naturalHeight) return
  size.value = { width: image.naturalWidth, height: image.naturalHeight }
  emit('image-load', size.value)
}

const normalizedElements = computed(() => props.elements.map((el) => normalizeCertificateTemplateElement(el)))

// Text is measured with the loaded faces, so lay it out again when they arrive.
const fontsLoaded = ref(0)
watch(
  () => normalizedElements.value.map((el) => `${el.fontFamily}:${el.bold}`).join(),
  () => loadCertificateFonts(normalizedElements.value).then(() => fontsLoaded.value++),
  { immediate: true },
)

function getText(el: CertificateTemplateElement): string {
  if (el.type === 'placeholder') return (el.placeholderKey && props.placeholders[el.placeholderKey]) || ''
  return el.content ?? ''
}

const texts = computed(() => {
  const image = size.value
  if (!image) return []
  void fontsLoaded.value
  return normalizedElements.value.map((el) => {
    const text = getText(el)
    return { el, text, ...layoutCertificateText(el, text, image.width, image.height) }
  })
})

// 2px is the border of the frame.
const frameStyle = computed(() =>
  props.maxHeight != null && size.value
    ? { maxWidth: `${(props.maxHeight * size.value.width) / size.value.height + 2}px` }
    : undefined,
)
</script>

<template>
  <div
    class="mx-auto w-full rounded-lg border bg-muted/30"
    :class="{ 'overflow-hidden': !slots.default }"
    :style="frameStyle"
  >
    <div class="relative">
      <img v-if="imageUrl" :src="imageUrl" alt="" class="block h-auto w-full min-w-0" @load="onImageLoad" />
      <svg
        v-if="size"
        class="pointer-events-none absolute inset-0 size-full"
        :viewBox="`0 0 ${size.width} ${size.height}`"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <text
          v-for="(item, index) in texts"
          :key="index"
          xml:space="preserve"
          :x="item.x"
          :y="item.baselineY"
          :font-size="item.fontSize"
          :fill="item.el.color || '#000000'"
          :style="{
            fontFamily: certificateFontFamily(item.el.fontFamily),
            fontWeight: item.el.bold ? 700 : 400,
            fontKerning: 'none',
            fontSynthesis: 'none',
            whiteSpace: 'pre',
            textRendering: 'geometricPrecision',
          }"
        >{{ item.text }}</text>
      </svg>
      <div v-if="size && slots.default" class="absolute inset-0">
        <slot />
      </div>
    </div>
  </div>
</template>
