<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChevronDown, Plus, Trash2, Type } from 'lucide-vue-next'
import {
  CERTIFICATE_PREVIEW_FONT_FAMILY,
  REFERENCE_HEIGHT,
  createDefaultCertificateElement,
  normalizeCertificateTemplateElement,
  type CertificateTemplateElement,
} from '@/components/certificates/certificate-template-defaults'
import CertificateFilledPreview from '@/components/certificates/CertificateFilledPreview.vue'
import { FormField, IconButton, ImageViewer, SectionHeader } from '@/components/shared'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'

const PLACEHOLDER_KEYS = [
  'operator_callsign',
  'operator_name',
  'operator_country',
  'operator_city',
  'operator_district',
  'net_name',
  'net_date',
  'net_operator_callsign',
  'net_operator_name',
  'branch_name',
  'branch_callsign',
  'certificate_serial',
  'participant_number',
  'issue_date',
  'contest_name',
  'contest_period',
  'award_rank',
  'award_score',
  'award_type',
] as const

const props = withDefaults(
  defineProps<{
    modelValue: CertificateTemplateElement[]
    imagePath: string
    disabled?: boolean
  }>(),
  { disabled: false }
)

const emit = defineEmits<{
  'update:modelValue': [value: CertificateTemplateElement[]]
}>()

const { t } = useI18n()

const imageUrl = computed(() => {
  const path = props.imagePath
  if (!path) return ''
  if (path.startsWith('http')) return path
  const baseUrl = (import.meta.env.VITE_API_URL || '').replace(/\/api$/, '')
  return `${baseUrl}${path}`
})

const elements = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val),
})

const usedPlaceholderKeys = computed(() => {
  const set = new Set<string>()
  for (const el of elements.value) {
    if (el.type === 'placeholder' && el.placeholderKey) set.add(el.placeholderKey)
  }
  return set
})

const availablePlaceholderKeys = computed(() =>
  PLACEHOLDER_KEYS.filter((k) => !usedPlaceholderKeys.value.has(k))
)

const addStaticText = () => {
  const next = createDefaultCertificateElement('static')
  elements.value = [...elements.value, next]
}

const addPlaceholder = (key: string) => {
  const next = createDefaultCertificateElement('placeholder', key)
  elements.value = [...elements.value, next]
}

/** x,y % (0-100); eski piksel verisi varsa gösterim için %'e çeviriyoruz */
const normalizedElements = computed(() =>
  elements.value.map((el) => normalizeCertificateTemplateElement(el))
)

const canvasRef = ref<Element | null>(null)
const canvasHeight = ref(REFERENCE_HEIGHT)
let resizeObserver: ResizeObserver | null = null
onMounted(() => {
  if (!canvasRef.value) return
  const height = (canvasRef.value as HTMLElement).offsetHeight
  canvasHeight.value = height || REFERENCE_HEIGHT
  resizeObserver = new ResizeObserver((entries) => {
    const el = entries[0]?.target as HTMLElement
    if (el) canvasHeight.value = el.offsetHeight || REFERENCE_HEIGHT
  })
  resizeObserver.observe(canvasRef.value as any)
})
onUnmounted(() => {
  resizeObserver?.disconnect()
})

const scaledFontSize = (fontSize: number) =>
  Math.round((fontSize * canvasHeight.value) / REFERENCE_HEIGHT)

const elementCardTitle = (el: CertificateTemplateElement) => {
  if (el.type === 'static') return el.content?.trim() || t('certificates.elementStatic')
  const key = el.placeholderKey || 'operator_callsign'
  return t(`certificates.placeholders.${key}`)
}

const updateElement = (index: number, patch: Partial<CertificateTemplateElement>) => {
  const list = [...elements.value]
  const current = list[index]
  if (current == null) return
  list[index] = {
    type: patch.type ?? current.type,
    content: patch.content !== undefined ? patch.content : current.content,
    placeholderKey: patch.placeholderKey !== undefined ? patch.placeholderKey : current.placeholderKey,
    x: patch.x ?? current.x,
    y: patch.y ?? current.y,
    boxWidth: patch.boxWidth ?? current.boxWidth,
    boxHeight: patch.boxHeight ?? current.boxHeight,
    textAlign: patch.textAlign ?? current.textAlign,
    fontSize: patch.fontSize ?? current.fontSize,
    color: patch.color ?? current.color,
    fontFamily: patch.fontFamily ?? current.fontFamily,
    bold: patch.bold ?? current.bold,
  }
  elements.value = list
}

const isSerialElement = (el: CertificateTemplateElement) =>
  el.type === 'placeholder' && el.placeholderKey === 'certificate_serial'

const removeElement = (index: number) => {
  const el = elements.value[index]
  if (el && isSerialElement(el)) return
  elements.value = elements.value.filter((_, i) => i !== index)
}

const previewLabel = (el: CertificateTemplateElement) => {
  if (el.type === 'static') return el.content || '…'
  const key = el.placeholderKey || 'operator_callsign'
  return t(`certificates.placeholders.${key}`)
}

const viewerOpen = ref(false)
const viewerImages = computed(() => (imageUrl.value ? [{ src: imageUrl.value, alt: t('certificates.previewFull') }] : []))
const viewerPlaceholders = computed(() =>
  Object.fromEntries(
    normalizedElements.value
      .filter((el) => el.type === 'placeholder')
      .map((el) => [el.placeholderKey || 'operator_callsign', previewLabel(el)]),
  ),
)

const getAlignmentClass = (align: CertificateTemplateElement['textAlign']) => {
  if (align === 'left') return 'justify-start text-left'
  if (align === 'right') return 'justify-end text-right'
  return 'justify-center text-center'
}

const CERTIFICATE_BOX_FRAME_CLASS =
  'absolute pointer-events-none border-2 border-white/85 bg-black/10 ring-1 ring-black/45 shadow-[0_0_0_1px_rgba(0,0,0,0.28),0_2px_6px_rgba(0,0,0,0.35)]'
</script>

<template>
  <div class="space-y-4">
    <div>
      <SectionHeader size="sm" as="h4" class="mb-1" :title="t('certificates.elementsSection')" />
      <p class="text-xs text-muted-foreground">
        {{ t('certificates.elementsHint') }}
      </p>
    </div>

    <!-- Canvas preview: x,y % ile; font yüksekliğe göre ölçeklenir -->
    <button
      ref="canvasRef"
      v-if="imageUrl"
      type="button"
      class="relative block w-full cursor-zoom-in rounded-md border border-input bg-muted/30 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style="aspect-ratio: 4/3; max-height: 240px;"
      :aria-label="t('certificates.previewFull')"
      @click="viewerOpen = true"
    >
      <img
        :src="imageUrl"
        alt=""
        class="absolute inset-0 size-full object-contain"
        draggable="false"
      />
      <div
        v-for="(el, idx) in normalizedElements"
        :key="idx"
        :class="CERTIFICATE_BOX_FRAME_CLASS"
        :style="{
          left: el.x + '%',
          top: el.y + '%',
          width: el.boxWidth + '%',
          height: el.boxHeight + '%',
        }"
      >
        <div
          class="flex size-full items-start whitespace-nowrap overflow-hidden"
          :class="getAlignmentClass(el.textAlign)"
          :style="{
            fontFamily: CERTIFICATE_PREVIEW_FONT_FAMILY,
            fontSize: scaledFontSize(el.fontSize) + 'px',
            color: el.color,
          }"
        >
          {{ previewLabel(el) }}
        </div>
      </div>
    </button>
    <ImageViewer v-model:open="viewerOpen" :images="viewerImages">
      <CertificateFilledPreview
        :image-path="imagePath"
        :elements="normalizedElements"
        :placeholders="viewerPlaceholders"
        class="w-full"
      />
    </ImageViewer>

    <div class="flex flex-wrap gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        :disabled="disabled || !imagePath"
        @click="addStaticText"
      >
        <Type class="size-4" />
        {{ t('certificates.addStaticText') }}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button
            type="button"
            variant="outline"
            size="sm"
            :disabled="disabled || !imagePath || availablePlaceholderKeys.length === 0"
          >
            <Plus class="size-4" />
            {{ t('certificates.addPlaceholder') }}
            <ChevronDown class="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem
            v-for="key in availablePlaceholderKeys"
            :key="key"
            @select="addPlaceholder(key)"
          >
            {{ t(`certificates.placeholders.${key}`) }}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
    <p v-if="!imagePath" class="text-xs text-muted-foreground">{{ t('certificates.uploadImageFirst') }}</p>
    <p v-else-if="availablePlaceholderKeys.length === 0" class="text-xs text-muted-foreground">{{ t('certificates.allPlaceholdersAdded') }}</p>

    <!-- Element list -->
    <div v-if="elements.length > 0" class="space-y-3">
      <Separator />
      <details
        v-for="(el, idx) in elements"
        :key="idx"
        class="group rounded-md border border-input bg-background"
      >
        <summary
          class="flex items-center justify-between gap-2 cursor-pointer list-none px-3 py-2.5 text-xs font-medium text-muted-foreground hover:bg-muted/50 rounded-md [&::-webkit-details-marker]:hidden"
        >
          <span class="flex items-center gap-2">
            <ChevronDown class="size-4 shrink-0 transition-transform group-open:rotate-180 text-muted-foreground" />
            {{ elementCardTitle(el) }}
          </span>
          <IconButton
            v-if="!isSerialElement(el)"
            :label="t('common.delete')"
            variant="destructive"
            :disabled="disabled"
            @click.stop="removeElement(idx)"
          >
            <Trash2 class="size-4" />
          </IconButton>
          <span v-else class="text-xs text-muted-foreground shrink-0" :title="t('certificates.serialNoCannotDelete')">
            {{ t('certificates.serialNoFixed') }}
          </span>
        </summary>
        <div class="px-3 pb-3 pt-0 space-y-3 border-t pt-3">
          <FormField v-if="el.type === 'static'" v-slot="{ field }" class="space-y-1" label-class="text-xs" :label="t('certificates.elementStatic')">
            <Input
              v-bind="field"
              :model-value="el.content ?? ''"
              class="mt-1"
              :disabled="disabled"
              @update:model-value="(v) => updateElement(idx, { content: v == null ? undefined : String(v) })"
            />
          </FormField>
          <div class="grid gap-4 sm:grid-cols-2">
            <FormField v-slot="{ field }" class="space-y-1" label-class="text-xs" :label="`${t('certificates.positionHorizontalTopLeft')} (%)`">
              <Input
                v-bind="field"
                type="number"
                min="0"
                max="100"
                :model-value="String(normalizedElements[idx]?.x ?? el.x)"
                class="mt-1"
                :disabled="disabled"
                @update:model-value="(v) => updateElement(idx, { x: Number(v) || 0 })"
              />
            </FormField>
            <FormField v-slot="{ field }" class="space-y-1" label-class="text-xs" :label="`${t('certificates.positionVerticalTopLeft')} (%)`">
              <Input
                v-bind="field"
                type="number"
                min="0"
                max="100"
                :model-value="String(normalizedElements[idx]?.y ?? el.y)"
                class="mt-1"
                :disabled="disabled"
                @update:model-value="(v) => updateElement(idx, { y: Number(v) || 0 })"
              />
            </FormField>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <FormField v-slot="{ field }" class="space-y-1" label-class="text-xs" :label="`${t('certificates.boxWidth')} (%)`">
              <Input
                v-bind="field"
                type="number"
                min="0"
                max="100"
                :model-value="String(normalizedElements[idx]?.boxWidth ?? el.boxWidth)"
                class="mt-1"
                :disabled="disabled"
                @update:model-value="(v) => updateElement(idx, { boxWidth: Number(v) || 0 })"
              />
            </FormField>
            <FormField v-slot="{ field }" class="space-y-1" label-class="text-xs" :label="`${t('certificates.boxHeight')} (%)`">
              <Input
                v-bind="field"
                type="number"
                min="0"
                max="100"
                :model-value="String(normalizedElements[idx]?.boxHeight ?? el.boxHeight)"
                class="mt-1"
                :disabled="disabled"
                @update:model-value="(v) => updateElement(idx, { boxHeight: Number(v) || 0 })"
              />
            </FormField>
          </div>
          <FormField v-slot="{ field }" class="space-y-1" label-class="text-xs" :label="t('certificates.textAlign')">
            <Select
              :model-value="normalizedElements[idx]?.textAlign ?? el.textAlign"
              :disabled="disabled"
              @update:model-value="(v) => updateElement(idx, { textAlign: (v as 'left' | 'center' | 'right') || 'center' })"
            >
              <SelectTrigger v-bind="field" class="w-full mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="left">{{ t('certificates.alignLeft') }}</SelectItem>
                <SelectItem value="center">{{ t('certificates.alignCenter') }}</SelectItem>
                <SelectItem value="right">{{ t('certificates.alignRight') }}</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
          <FormField v-slot="{ field }" class="space-y-1" label-class="text-xs" :label="t('certificates.fontSize')">
            <Input
              v-bind="field"
              type="number"
              min="1"
              max="120"
              :model-value="String(el.fontSize)"
              class="mt-1 max-w-[8rem]"
              :disabled="disabled"
              @update:model-value="(v) => updateElement(idx, { fontSize: Number(v) || 16 })"
            />
          </FormField>
          <FormField group class="space-y-1" label-class="text-xs" :label="t('certificates.color')">
            <div class="flex gap-2 mt-1 items-center">
              <input
                type="color"
                :value="el.color"
                class="h-9 w-14 rounded-md border border-input cursor-pointer"
                :disabled="disabled"
                @input="(e) => updateElement(idx, { color: (e.target as HTMLInputElement).value })"
              />
              <Input
                :model-value="el.color"
                class="flex-1 font-mono text-sm"
                :disabled="disabled"
                @update:model-value="(v) => updateElement(idx, { color: v == null ? undefined : String(v) })"
              />
            </div>
          </FormField>
        </div>
      </details>
    </div>
  </div>
</template>
