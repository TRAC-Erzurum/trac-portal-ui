<script setup lang="ts" generic="T extends string | number">
/** Single choice among a few short options, shown side by side (radio semantics, arrow keys). */
import { RadioGroupItem, RadioGroupRoot } from 'reka-ui'
import { cn } from '@/lib/utils'

const props = defineProps<{
  modelValue: T
  options: ReadonlyArray<{ value: T; label: string }>
  disabled?: boolean
  ariaLabel?: string
  ariaLabelledby?: string
  class?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: T]
}>()
</script>

<template>
  <RadioGroupRoot
    :model-value="props.modelValue"
    :disabled="props.disabled"
    :aria-label="props.ariaLabel"
    :aria-labelledby="props.ariaLabelledby"
    orientation="horizontal"
    :class="cn(
      'flex h-9 w-full items-stretch gap-1.5',
      'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
      props.class,
    )"
    @update:model-value="emit('update:modelValue', $event as T)"
  >
    <RadioGroupItem
      v-for="option in props.options"
      :key="String(option.value)"
      :value="option.value"
      class="flex min-w-0 flex-1 items-center justify-center truncate rounded-sm border border-outline-edge bg-card px-2 font-heading text-sm font-semibold outline-none transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
    >
      {{ option.label }}
    </RadioGroupItem>
  </RadioGroupRoot>
</template>
