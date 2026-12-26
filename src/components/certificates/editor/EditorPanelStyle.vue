<script setup lang="ts">
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { Minus, Plus } from 'lucide-vue-next'
import { CERTIFICATE_FONTS } from '@/components/certificates/certificate-fonts'
import type { CertificateFontKey } from '@/components/certificates/certificate-template-defaults'
import { IconButton } from '@/components/shared'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { EditorElement } from './editor-types'
import { clamp } from './snapping'

const props = defineProps<{ element: EditorElement }>()

const emit = defineEmits<{
  /** `key` groups quick successive changes into one undo step. */
  update: [patch: Partial<EditorElement>, key?: string]
}>()

const { t } = useI18n()
const id = useId()

const hasBold = computed(
  () => CERTIFICATE_FONTS.find((font) => font.key === props.element.fontFamily)?.hasBold ?? true,
)

function setSize(value: number) {
  if (Number.isFinite(value)) emit('update', { fontSize: clamp(value, 1, 120) }, 'fontSize')
}

function onSizeChange(event: Event) {
  const input = event.target as HTMLInputElement
  if (input.value !== '') setSize(Number(input.value))
}
</script>

<template>
  <div class="space-y-3">
    <div class="space-y-1">
      <Label :for="`${id}-font`">{{ t('certificates.editor.font') }}</Label>
      <Select
        :model-value="element.fontFamily"
        @update:model-value="emit('update', { fontFamily: $event as CertificateFontKey })"
      >
        <SelectTrigger :id="`${id}-font`" class="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem v-for="font in CERTIFICATE_FONTS" :key="font.key" :value="font.key">
            <span :style="{ fontFamily: font.family }">{{ font.label }}</span>
          </SelectItem>
        </SelectContent>
      </Select>
    </div>

    <div class="flex items-center gap-2">
      <Checkbox
        :id="`${id}-bold`"
        :model-value="hasBold && element.bold"
        :disabled="!hasBold"
        @update:model-value="emit('update', { bold: $event === true })"
      />
      <Label :for="`${id}-bold`">{{ t('certificates.editor.bold') }}</Label>
    </div>

    <div class="space-y-1">
      <Label :for="`${id}-size`">{{ t('certificates.fontSize') }}</Label>
      <div class="flex items-center gap-2">
        <IconButton variant="outline" size="icon" :label="t('certificates.editor.fontSmaller')" @click="setSize(element.fontSize - 1)">
          <Minus />
        </IconButton>
        <Input :id="`${id}-size`" type="number" min="1" max="120" class="w-20 text-center" :model-value="element.fontSize" @change="onSizeChange" />
        <IconButton variant="outline" size="icon" :label="t('certificates.editor.fontLarger')" @click="setSize(element.fontSize + 1)">
          <Plus />
        </IconButton>
      </div>
    </div>

    <div class="space-y-1">
      <Label :for="`${id}-color`">{{ t('certificates.color') }}</Label>
      <input
        :id="`${id}-color`"
        type="color"
        :value="element.color"
        class="block h-9 w-14 cursor-pointer rounded-md border border-input"
        @input="emit('update', { color: ($event.target as HTMLInputElement).value }, 'color')"
      >
    </div>
  </div>
</template>
