<script setup lang="ts">
import { cn } from '@/lib/utils'

const props = defineProps<{ class?: string }>()
</script>

<template>
  <div
    :class="cn('flex flex-row justify-end gap-2 [&>[data-slot=button]]:min-w-24 [&>[data-slot=button]]:flex-1 lg:[&>[data-slot=button]]:flex-none', props.class)"
  >
    <slot />
  </div>
</template>
