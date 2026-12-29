<script setup lang="ts">
import type { TooltipTriggerProps } from "reka-ui"
import { TooltipTrigger } from "reka-ui"
import { inject, onBeforeUnmount } from "vue"
import { tooltipTouchKey } from "./context"

const LONG_PRESS_MS = 500
const MOVE_TOLERANCE_PX = 10
const CLOSE_AFTER_LIFT_MS = 1500
/** How long after the lift a click still counts as part of the long press. */
const CLICK_AFTER_LIFT_MS = 300

const props = defineProps<TooltipTriggerProps>()
const tooltip = inject(tooltipTouchKey)!

let touch = false
let wasOpen = false
let longPressed = false
let start = { x: 0, y: 0 }
let pressTimer: number | undefined
let closeTimer: number | undefined
let clickTimer: number | undefined

function clearTimers() {
  clearTimeout(pressTimer)
  clearTimeout(closeTimer)
  clearTimeout(clickTimer)
}

function onPointerDown(event: PointerEvent) {
  clearTimers()
  longPressed = false
  touch = event.pointerType === "touch"
  if (!touch) return
  wasOpen = tooltip.open.value
  if (tooltip.tap() || tooltip.disabled()) return
  start = { x: event.clientX, y: event.clientY }
  pressTimer = window.setTimeout(() => {
    longPressed = true
    tooltip.open.value = true
  }, LONG_PRESS_MS)
}

function onPointerMove(event: PointerEvent) {
  if (event.pointerType !== "touch") return
  if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > MOVE_TOLERANCE_PX) clearTimeout(pressTimer)
}

// Lift, or the browser taking the pointer over to scroll.
function onPointerEnd(event: PointerEvent) {
  if (event.pointerType !== "touch") return
  clearTimeout(pressTimer)
  if (!longPressed) return
  closeTimer = window.setTimeout(() => (tooltip.open.value = false), CLOSE_AFTER_LIFT_MS)
  clickTimer = window.setTimeout(() => (longPressed = false), CLICK_AFTER_LIFT_MS)
}

// Capture phase, so the click that ends a long press never reaches the trigger's own action.
function onClickCapture(event: MouseEvent) {
  if (!longPressed) return
  longPressed = false
  event.preventDefault()
  event.stopImmediatePropagation()
}

function onClick() {
  if (tooltip.tap()) {
    if (touch) tooltip.open.value = !wasOpen
    else tooltip.open.value = tooltip.keepOpenOnClick()
  }
  touch = false
}

function onContextMenu(event: Event) {
  if (touch) event.preventDefault()
}

onBeforeUnmount(clearTimers)
</script>

<template>
  <TooltipTrigger
    data-slot="tooltip-trigger"
    v-bind="props"
    class="touch-manipulation select-none [-webkit-touch-callout:none]"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerEnd"
    @pointercancel="onPointerEnd"
    @click.capture="onClickCapture"
    @click="onClick"
    @contextmenu="onContextMenu"
  >
    <slot />
  </TooltipTrigger>
</template>
