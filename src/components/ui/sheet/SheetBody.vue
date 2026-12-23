<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()
</script>

<template>
  <div
    data-slot="sheet-body"
    :class="cn('min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6', props.class)"
  >
    <slot />
  </div>
</template>
