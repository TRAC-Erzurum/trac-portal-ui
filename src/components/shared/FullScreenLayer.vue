<script setup lang="ts">
import { DialogContent, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'

/**
 * A full-screen working layer that may open on top of a form sheet (certificate template editor).
 * It never closes itself: Escape emits `close-request` and the owner decides. Outside clicks are ignored.
 */
const props = defineProps<{
  open: boolean
  /** Accessible name of the layer. */
  label: string
}>()

const emit = defineEmits<{
  'close-request': []
}>()

defineSlots<{ default?: () => unknown }>()

function onEscape(event: KeyboardEvent) {
  event.preventDefault()
  emit('close-request')
}

// Focus the layer itself, not its first control, so no tooltip or phone keyboard opens with it.
function onOpenAutoFocus(event: Event) {
  event.preventDefault()
  if (event.target instanceof HTMLElement) event.target.focus()
}
</script>

<template>
  <DialogRoot :open="props.open">
    <DialogPortal>
      <DialogContent
        :aria-describedby="undefined"
        class="fixed inset-0 z-[920] flex h-dvh flex-col bg-background pt-[env(safe-area-inset-top,0px)] pr-[env(safe-area-inset-right,0px)] pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] text-foreground outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
        @escape-key-down="onEscape"
        @interact-outside="(event: Event) => event.preventDefault()"
        @open-auto-focus="onOpenAutoFocus"
      >
        <DialogTitle class="sr-only">{{ props.label }}</DialogTitle>
        <slot />
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
