<script setup lang="ts">
import { onBeforeUnmount, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMediaQuery } from '@vueuse/core'
import { DialogContent, DialogOverlay, DialogPortal, DialogRoot } from 'reka-ui'
import { X } from 'lucide-vue-next'
import { SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import IconButton from './IconButton.vue'

/**
 * A bottom sheet only as tall as its content (at most half the screen), so what is behind stays visible.
 * It sits above `FullScreenLayer`. With `desktopPanel` it is a small centered panel from `md` up.
 */
const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    description?: string
    desktopPanel?: boolean
  }>(),
  { description: undefined, desktopPanel: false },
)

const emit = defineEmits<{
  'update:open': [value: boolean]
  /** Height the sheet covers at the bottom of the viewport; 0 when closed or shown as a centered panel. */
  resize: [height: number]
}>()

const slots = defineSlots<{
  /** Shown instead of the title, which stays for screen readers. */
  heading?: () => unknown
  default?: () => unknown
  footer?: () => unknown
}>()

const { t } = useI18n()
const isDesktop = useMediaQuery('(min-width: 768px)')

// A plain element inside the dialog: it exists exactly while the sheet is shown.
const content = shallowRef<HTMLElement | null>(null)
let observer: ResizeObserver | null = null
function report() {
  const element = content.value
  emit('resize', element && !(props.desktopPanel && isDesktop.value) ? element.offsetHeight : 0)
}
watch([content, isDesktop], () => {
  observer?.disconnect()
  observer = null
  if (content.value) {
    observer = new ResizeObserver(report)
    observer.observe(content.value)
  }
  report()
})
onBeforeUnmount(() => observer?.disconnect())

// Focus the sheet itself: no tooltip on the close button and no phone keyboard until a field is tapped.
function onOpenAutoFocus(event: Event) {
  event.preventDefault()
  if (event.target instanceof HTMLElement) event.target.focus()
}
</script>

<template>
  <DialogRoot :open="props.open" @update:open="emit('update:open', $event)">
    <DialogPortal>
      <DialogOverlay
        :class="cn('fixed inset-0 z-[930]', props.desktopPanel && 'md:bg-black/60')"
      />
      <DialogContent
        v-bind="props.description ? {} : { 'aria-describedby': undefined }"
        :class="cn(
          'fixed inset-x-0 bottom-0 z-[930] flex max-h-[50dvh] flex-col rounded-t-xl border-t bg-background text-foreground shadow-lg outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom',
          props.desktopPanel && 'md:inset-auto md:top-1/2 md:left-1/2 md:w-full md:max-w-md md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl md:border md:data-[state=closed]:fade-out-0 md:data-[state=open]:fade-in-0 md:data-[state=closed]:slide-out-to-bottom-0 md:data-[state=open]:slide-in-from-bottom-0',
        )"
        @open-auto-focus="onOpenAutoFocus"
      >
        <div ref="content" class="flex min-h-0 flex-col">
          <SheetHeader>
            <SheetTitle :class="slots.heading && 'sr-only'">{{ props.title }}</SheetTitle>
            <div v-if="slots.heading" class="pr-8 text-left">
              <slot name="heading" />
            </div>
            <SheetDescription v-if="props.description">{{ props.description }}</SheetDescription>
          </SheetHeader>
          <IconButton
            :label="t('common.close')"
            size="icon-sm"
            class="absolute top-3 right-3"
            @click="emit('update:open', false)"
          >
            <X class="size-4" />
          </IconButton>

          <div
            v-if="slots.default"
            class="min-h-0 flex-1 overflow-y-auto px-4 sm:px-6"
            :class="slots.footer ? 'pb-4' : 'pb-[calc(1rem+env(safe-area-inset-bottom,0px))]'"
          >
            <slot />
          </div>
          <SheetFooter v-if="slots.footer">
            <slot name="footer" />
          </SheetFooter>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
