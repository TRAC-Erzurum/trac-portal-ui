<script setup lang="ts">
import type { PrimitiveProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import type { ButtonVariants } from "."
import { Loader2 } from "lucide-vue-next"
import { Primitive } from "reka-ui"
import { cn } from "@/lib/utils"
import { buttonVariants } from "."

interface Props extends PrimitiveProps {
  variant?: ButtonVariants["variant"]
  size?: ButtonVariants["size"]
  class?: HTMLAttributes["class"]
  /**
   * Request in progress: shows a spinner before the label (in place of a leading icon), keeps the
   * label, disables the button and sets `aria-busy`.
   */
  loading?: boolean
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  as: "button",
  loading: false,
  disabled: false,
})
</script>

<template>
  <Primitive
    data-slot="button"
    :as="as"
    :as-child="asChild"
    :class="cn(
      buttonVariants({ variant, size }),
      // The spinner takes the place of a leading icon, so the width stays the same.
      props.loading && '[&>svg:nth-of-type(2)]:hidden',
      props.class,
    )"
    :disabled="props.disabled || props.loading || undefined"
    :aria-busy="props.loading || undefined"
  >
    <Loader2 v-if="props.loading" class="size-4 animate-spin" aria-hidden="true" />
    <slot />
  </Primitive>
</template>
