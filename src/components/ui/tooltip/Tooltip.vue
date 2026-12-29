<script setup lang="ts">
import type { TooltipRootEmits, TooltipRootProps } from "reka-ui"
import { reactiveOmit, useVModel } from "@vueuse/core"
import { TooltipRoot, useForwardProps } from "reka-ui"
import { provide, type Ref } from "vue"
import { tooltipTouchKey } from "./context"

/**
 * On touch screens a long press on the trigger shows the tooltip and a tap only runs the trigger's action.
 * Set `tap` when the trigger only explains something: a tap then toggles the tooltip.
 */
const props = withDefaults(defineProps<TooltipRootProps & { tap?: boolean }>(), {
  open: undefined,
})
const emits = defineEmits<TooltipRootEmits>()

const open = useVModel(props, "open", emits, { passive: true, defaultValue: props.defaultOpen ?? false }) as Ref<boolean>
const forwarded = useForwardProps(reactiveOmit(props, "open", "defaultOpen", "tap"))

provide(tooltipTouchKey, {
  open,
  tap: () => props.tap,
  disabled: () => !!props.disabled,
  keepOpenOnClick: () => !!props.disableClosingTrigger,
})
</script>

<template>
  <TooltipRoot
    data-slot="tooltip"
    v-bind="forwarded"
    :open="open"
    :disable-closing-trigger="props.tap || props.disableClosingTrigger"
    @update:open="open = $event"
  >
    <slot />
  </TooltipRoot>
</template>
