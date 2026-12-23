<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogRoot,
  AlertDialogTitle,
} from 'reka-ui'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * Controlled confirmation dialog. It stays open after `confirm` so the caller can run a request with
 * `loading` and close it when done. For a plain yes/no question use `useConfirm()` instead.
 *
 * z-[1100] keeps it above sheets (900), photo and map overlays (950) and dropdowns (1000).
 */
interface Props {
  open: boolean
  title: string
  description?: string
  /** Defaults to `common.confirm` */
  confirmLabel?: string
  /** Defaults to `common.cancel` */
  cancelLabel?: string
  /** Styles the confirm button as a destructive action. */
  destructive?: boolean
  /** Request in progress: disables both buttons and blocks Escape. */
  loading?: boolean
  /** Blocks only the confirm button, e.g. until a required text is typed. */
  confirmDisabled?: boolean
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<Props>(), {
  description: undefined,
  confirmLabel: undefined,
  cancelLabel: undefined,
  destructive: false,
  loading: false,
  confirmDisabled: false,
})

const emit = defineEmits<{
  /** Only emitted with `false`, on Cancel or Escape. */
  'update:open': [open: boolean]
  confirm: []
  /** Cancel button or Escape. */
  cancel: []
}>()

defineSlots<{
  /** Extra content between the description and the buttons */
  default?: () => unknown
}>()

const { t } = useI18n()

function onOpenChange(open: boolean) {
  if (open || props.loading) return
  emit('update:open', false)
  emit('cancel')
}
</script>

<template>
  <AlertDialogRoot :open="props.open" @update:open="onOpenChange">
    <AlertDialogPortal>
      <AlertDialogOverlay
        class="fixed inset-0 z-[1100] bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
      />
      <AlertDialogContent
        v-bind="props.description ? {} : { 'aria-describedby': undefined }"
        :class="cn(
          'fixed left-1/2 top-1/2 z-[1100] grid max-h-[85vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-lg border border-border bg-background p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
          props.class,
        )"
      >
        <div class="flex flex-col gap-y-1.5 text-center sm:text-left">
          <AlertDialogTitle class="text-lg font-semibold leading-none tracking-tight">
            {{ props.title }}
          </AlertDialogTitle>
          <AlertDialogDescription
            v-if="props.description"
            class="whitespace-pre-line break-words text-sm text-muted-foreground"
          >
            {{ props.description }}
          </AlertDialogDescription>
        </div>
        <slot />
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <AlertDialogCancel as-child>
            <Button type="button" variant="outline" :disabled="props.loading">
              {{ props.cancelLabel ?? t('common.cancel') }}
            </Button>
          </AlertDialogCancel>
          <Button
            type="button"
            :variant="props.destructive ? 'destructive' : 'outline'"
            :disabled="props.loading || props.confirmDisabled"
            :aria-busy="props.loading || undefined"
            @click="emit('confirm')"
          >
            {{ props.loading ? t('common.loading') : (props.confirmLabel ?? t('common.confirm')) }}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialogPortal>
  </AlertDialogRoot>
</template>
