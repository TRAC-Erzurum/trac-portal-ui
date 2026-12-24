<!-- Label, value and an optional button inside an Operatör kartı card. The row itself never navigates. -->
<script setup lang="ts">
defineProps<{
  label?: string
  value: string
  sub?: string
}>()

defineSlots<{ default?: () => unknown }>()
</script>

<template>
  <li class="flex items-center gap-3 border-t py-2.5 first:border-t-0 first:pt-0 last:pb-0">
    <div class="min-w-0 flex-1">
      <p v-if="label" class="text-xs text-muted-foreground">{{ label }}</p>
      <p class="text-sm font-medium break-words">{{ value }}</p>
      <p v-if="sub" class="text-xs text-muted-foreground break-words">{{ sub }}</p>
    </div>
    <div v-if="$slots.default" class="shrink-0">
      <slot />
    </div>
  </li>
</template>
