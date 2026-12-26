<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChevronDown } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { Box, EditorElement } from './editor-types'
import { clamp, round2 } from './snapping'

defineProps<{ element: EditorElement }>()

const emit = defineEmits<{ update: [patch: Partial<Box>, key: string] }>()

const { t } = useI18n()
const id = useId()
const expanded = ref(false)

const fields = computed<{ key: keyof Box; label: string; min: number }[]>(() => [
  { key: 'x', label: t('certificates.positionHorizontalTopLeft'), min: 0 },
  { key: 'y', label: t('certificates.positionVerticalTopLeft'), min: 0 },
  { key: 'boxWidth', label: t('certificates.boxWidth'), min: 3 },
  { key: 'boxHeight', label: t('certificates.boxHeight'), min: 2 },
])

// Committed on change, not while typing: clamping "1" on the way to "12" would rewrite the input.
function onChange(key: keyof Box, min: number, event: Event) {
  const input = event.target as HTMLInputElement
  const value = Number(input.value)
  if (input.value === '' || !Number.isFinite(value)) return
  emit('update', { [key]: round2(clamp(value, min, 100)) }, key)
}
</script>

<template>
  <div class="space-y-2">
    <Button variant="outline" class="w-full" :aria-expanded="expanded" @click="expanded = !expanded">
      {{ t('certificates.editor.advanced') }}
      <ChevronDown :class="expanded && 'rotate-180'" />
    </Button>
    <div v-if="expanded" class="grid grid-cols-2 gap-2">
      <div v-for="field in fields" :key="field.key" class="space-y-1">
        <Label :for="`${id}-${field.key}`" class="text-xs">{{ field.label }} (%)</Label>
        <Input
          :id="`${id}-${field.key}`"
          type="number"
          :min="field.min"
          max="100"
          step="0.5"
          :model-value="element[field.key]"
          @change="onChange(field.key, field.min, $event)"
        />
      </div>
    </div>
  </div>
</template>
