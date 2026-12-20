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
      'border-input dark:bg-input/30 flex h-9 w-full items-stretch gap-1 rounded-md border bg-transparent p-[3px] shadow-xs',
      'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
      props.class,
    )"
    @update:model-value="emit('update:modelValue', $event as T)"
  >
    <RadioGroupItem
      v-for="option in props.options"
      :key="String(option.value)"
      :value="option.value"
      class="flex min-w-0 flex-1 items-center justify-center truncate rounded-[5px] border border-transparent px-2 text-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none data-[state=checked]:border-primary data-[state=checked]:bg-primary/5 data-[state=checked]:font-medium data-[state=checked]:text-primary dark:data-[state=checked]:bg-primary/15 dark:data-[state=checked]:text-foreground"
    >
      {{ option.label }}
    </RadioGroupItem>
  </RadioGroupRoot>
</template>
