<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()
</script>

<template>
  <div
    data-slot="sheet-footer"
    :class="cn(
      'flex shrink-0 flex-row flex-wrap justify-end gap-3 border-t bg-background px-4 py-3 sm:px-6',
      // Clears the home indicator on notched phones; env() is 0 elsewhere, so this is py-3.
      'pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]',
      // Footer buttons: at least min-w-24; equal halves in one row below lg, natural width from lg up.
      '[&>[data-slot=button]]:min-w-24 [&>[data-slot=button]]:flex-1 lg:[&>[data-slot=button]]:flex-none',
      props.class,
    )"
  >
    <slot />
  </div>
</template>
