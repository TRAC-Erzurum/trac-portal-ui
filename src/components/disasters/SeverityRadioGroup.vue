<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { OBSERVATION_SEVERITY_TONE } from '@/lib/status-tones'
import { TONE_BADGE_CLASS, type Tone } from '@/lib/tone'
import { cn } from '@/lib/utils'
import type { ObservationSeverity } from '@/types/disaster'

type SeverityValue = ObservationSeverity | 'NONE'

const props = defineProps<{
  modelValue: SeverityValue
  labelId?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: SeverityValue]
}>()

const { t } = useI18n()

const OPTIONS: readonly SeverityValue[] = ['NONE', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL']

/** Ring of the selected option, in the base color of its tone. */
const TONE_RING_CLASS: Readonly<Record<Tone, string>> = {
  neutral: 'ring-border',
  primary: 'ring-primary',
  info: 'ring-info',
  success: 'ring-success',
  warning: 'ring-warning',
  high: 'ring-severity-high',
  danger: 'ring-destructive',
}

function labelKey(value: SeverityValue): string {
  return value === 'NONE' ? 'disaster.severityNone' : `disaster.severityLevel.${value}`
}

function select(value: SeverityValue) {
  emit('update:modelValue', value)
}

function optionClass(value: SeverityValue): string {
  if (props.modelValue !== value) {
    return 'border border-border text-muted-foreground hover:bg-muted/50'
  }
  if (value === 'NONE') {
    return cn('bg-muted text-foreground ring-2 ring-offset-1', TONE_RING_CLASS.neutral)
  }
  const tone = OBSERVATION_SEVERITY_TONE[value]
  return cn(TONE_BADGE_CLASS[tone], 'ring-2 ring-offset-1', TONE_RING_CLASS[tone])
}
</script>

<template>
  <div
    role="radiogroup"
    :aria-labelledby="labelId"
    class="flex flex-wrap gap-2"
  >
    <button
      v-for="value in OPTIONS"
      :key="value"
      type="button"
      role="radio"
      :aria-checked="modelValue === value"
      class="rounded-full px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      :class="optionClass(value)"
      @click="select(value)"
    >
      {{ t(labelKey(value)) }}
    </button>
  </div>
</template>
