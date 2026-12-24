<script setup lang="ts">
import type { Component, HTMLAttributes } from "vue"
import { computed } from "vue"
import { RouterLink } from "vue-router"
import { cn } from "@/lib/utils"

const props = withDefaults(defineProps<{
  class?: HTMLAttributes["class"]
  /** Dense lists: smaller padding and gap. */
  compact?: boolean
  /** The whole card is a link or a button: hover and focus ring. */
  interactive?: boolean
  /** The chosen item in a picker. */
  selected?: boolean
  /** Root element: `div` (default), `article`, `button`, `RouterLink` or a component. */
  as?: string | Component
}>(), {
  as: "div",
})

const root = computed(() => (props.as === "RouterLink" ? RouterLink : props.as))
const buttonType = computed(() => (props.as === "button" ? "button" : undefined))
</script>

<template>
  <component
    :is="root"
    data-slot="card"
    :type="buttonType"
    :class="
      cn(
        'flex flex-col gap-3 rounded-lg border bg-card p-4 text-left text-card-foreground shadow-card',
        compact && 'gap-2 p-3',
        interactive && 'cursor-pointer outline-none transition-colors hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring',
        selected && 'border-primary bg-primary/5',
        props.class,
      )
    "
  >
    <slot />
  </component>
</template>
