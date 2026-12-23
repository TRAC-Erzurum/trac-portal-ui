<script setup lang="ts">
import type { PrimitiveProps } from "reka-ui"
import type { HTMLAttributes, VNode } from "vue"
import type { ButtonVariants } from "."
import { Comment, Fragment, Text, useSlots } from "vue"
import { Loader2 } from "lucide-vue-next"
import { Primitive } from "reka-ui"
import { cn } from "@/lib/utils"
import { buttonVariants } from "."

interface Props extends PrimitiveProps {
  variant?: ButtonVariants["variant"]
  size?: ButtonVariants["size"]
  class?: HTMLAttributes["class"]
  /**
   * Request in progress: disables the button, sets `aria-busy` and shows a spinner without
   * changing the width. When the content starts with an icon, the spinner takes that icon's place
   * and the label stays visible; a trailing icon is never touched. Without a leading icon the
   * spinner sits over the label, which keeps its space but is not painted. Ignored with `asChild`
   * (only `disabled`/`aria-busy` apply), so the slotted element is left as it is.
   */
  loading?: boolean
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  as: "button",
  loading: false,
  disabled: false,
})

const slots = useSlots()

function meaningful(nodes: VNode[]): VNode[] {
  return nodes.flatMap((node) => {
    if (node.type === Comment) return []
    if (node.type === Text) return String(node.children ?? "").trim() ? [node] : []
    if (node.type === Fragment) return meaningful((node.children as VNode[] | null) ?? [])
    return [node]
  })
}

/** True when the first rendered child is an icon (an `<svg>` or a component such as a lucide icon). */
function hasLeadingIcon(): boolean {
  const first = meaningful(slots.default?.() ?? [])[0]
  if (!first) return false
  return first.type === "svg" || typeof first.type === "object" || typeof first.type === "function"
}

/**
 * How the spinner is shown. One `Primitive` renders every mode, so toggling `loading` keeps the
 * same element (and keyboard focus) instead of swapping it.
 */
function spinnerMode(): "none" | "icon" | "overlay" {
  if (props.asChild || !props.loading) return "none"
  return hasLeadingIcon() ? "icon" : "overlay"
}
</script>

<template>
  <Primitive
    data-slot="button"
    :as="as"
    :as-child="asChild"
    :class="cn(
      buttonVariants({ variant, size }),
      // The spinner replaces the leading icon only, so the width stays the same.
      spinnerMode() === 'icon' && '[&>[data-slot=button-spinner]+svg]:hidden',
      spinnerMode() === 'overlay' && 'relative',
      props.class,
    )"
    :disabled="props.disabled || props.loading || undefined"
    :aria-busy="props.loading || undefined"
  >
    <template v-if="spinnerMode() === 'icon'">
      <Loader2 data-slot="button-spinner" class="size-4 animate-spin" aria-hidden="true" />
      <slot />
    </template>
    <template v-else-if="spinnerMode() === 'overlay'">
      <Loader2 data-slot="button-spinner" class="absolute inset-0 m-auto size-4 animate-spin" aria-hidden="true" />
      <!-- The label keeps its space (stable width) and stays in the accessibility tree; only its color is cleared. -->
      <span class="contents text-transparent [&_svg]:invisible"><slot /></span>
    </template>
    <slot v-else />
  </Primitive>
</template>
