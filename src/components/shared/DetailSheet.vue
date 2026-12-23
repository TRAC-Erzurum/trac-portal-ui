<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'

/**
 * Sheet for everything that is not one form with one submit: details, help content, lists and
 * sheets with several independent actions. Header, scrollable body and an optional footer that
 * stays visible (the `SheetHeader`/`SheetBody`/`SheetFooter` regions).
 * Extra attributes and listeners (e.g. `@open-auto-focus`) go to `SheetContent`.
 */
interface Props {
  open: boolean
  title: string
  description?: string
  /** Width from the `sm` breakpoint for side sheets: sm 28rem, md 36rem (default), lg 42rem. Full width below it. */
  size?: 'sm' | 'md' | 'lg'
  /** `right` (default) or `bottom` (85dvh high, rounded top; `size` does not apply). */
  side?: 'right' | 'bottom'
  /** Body without padding and `space-y`, for a panel that manages its own padding. */
  flush?: boolean
  /** Classes for the scrollable body (`SheetBody`), e.g. `space-y-6`. No padding. */
  bodyClass?: HTMLAttributes['class']
  /** Classes for `SheetContent`. Layout only; width comes from `size`. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<Props>(), {
  description: undefined,
  size: 'md',
  side: 'right',
})

const emit = defineEmits<{
  'update:open': [open: boolean]
}>()

const slots = defineSlots<{
  /** Body content */
  default?: () => unknown
  /**
   * Actions next to the title, left of the close button, e.g. a "⋯" `ActionMenu` that holds
   * delete (D11). Omit for a plain header.
   */
  'header-actions'?: () => unknown
  /** Footer buttons, placed in `SheetFooter` (right-aligned, direct `Button` children sized). Omit for no footer. */
  footer?: (props: { close: () => void }) => unknown
}>()

function close() {
  emit('update:open', false)
}
</script>

<template>
  <Sheet :open="props.open" @update:open="emit('update:open', $event)">
    <SheetContent
      v-bind="{ ...$attrs, ...(props.description ? {} : { 'aria-describedby': undefined }) }"
      :side="props.side"
      :size="props.size"
      :class="props.class"
    >
      <SheetHeader v-if="slots['header-actions']" class="flex-row items-start gap-2">
        <div class="flex min-w-0 flex-1 flex-col gap-1.5">
          <SheetTitle>{{ props.title }}</SheetTitle>
          <SheetDescription v-if="props.description">{{ props.description }}</SheetDescription>
        </div>
        <div class="-mt-1 shrink-0">
          <slot name="header-actions" />
        </div>
      </SheetHeader>
      <SheetHeader v-else>
        <SheetTitle>{{ props.title }}</SheetTitle>
        <SheetDescription v-if="props.description">{{ props.description }}</SheetDescription>
      </SheetHeader>
      <SheetBody :class="[props.flush && 'space-y-0 p-0 sm:px-0', props.bodyClass]">
        <slot />
      </SheetBody>
      <SheetFooter v-if="slots.footer">
        <slot name="footer" :close="close" />
      </SheetFooter>
    </SheetContent>
  </Sheet>
</template>
