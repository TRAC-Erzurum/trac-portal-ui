<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()
</script>

<template>
  <div
    data-slot="sheet-header"
    :class="cn('flex shrink-0 flex-col gap-1.5 px-4 pt-4 pb-3 pr-12 sm:px-6 sm:pr-12', props.class)"
  >
    <slot />
  </div>
</template>
