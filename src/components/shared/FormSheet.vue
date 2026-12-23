<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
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
 * Right-hand sheet whose whole content is one form submitted by one button: header, scrollable
 * body and a footer that stays visible (the `SheetHeader`/`SheetBody`/`SheetFooter` regions).
 * Extra attributes and listeners (e.g. `@open-auto-focus`) go to `SheetContent`.
 */
interface Props {
  open: boolean
  title: string
  description?: string
  /** Width from the `sm` breakpoint: sm 28rem, md 36rem (default), lg 42rem. Full width below it. */
  size?: 'sm' | 'md' | 'lg'
  /** Defaults to `common.save` */
  submitLabel?: string
  /** Defaults to `common.cancel` */
  cancelLabel?: string
  /** Request in progress: disables both footer buttons and ignores further submits. */
  submitting?: boolean
  /** Disables only the submit button, e.g. while the form data loads. */
  submitDisabled?: boolean
  /** Renders the submit as `variant="destructive"`, e.g. a reject with an optional reason. */
  destructive?: boolean
  /** Turns off native browser validation; use with `useFormValidation`. */
  novalidate?: boolean
  /** Classes for the scrollable body (`SheetBody`), e.g. `space-y-6`. No padding. */
  bodyClass?: HTMLAttributes['class']
  /** Classes for `SheetContent`. Layout only; width comes from `size`. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<Props>(), {
  description: undefined,
  size: 'md',
  submitLabel: undefined,
  cancelLabel: undefined,
  submitting: false,
  submitDisabled: false,
  destructive: false,
  novalidate: false,
})

const emit = defineEmits<{
  'update:open': [open: boolean]
  submit: []
  /** The Cancel button was pressed; `update:open` (false) follows. */
  cancel: []
}>()

const slots = defineSlots<{
  /** Form fields */
  default?: () => unknown
  /**
   * Actions next to the title, left of the close button, e.g. a "⋯" `ActionMenu` that holds
   * delete (D11). Omit for a plain header.
   */
  'header-actions'?: () => unknown
  /**
   * Replaces the footer buttons; they are placed in `SheetFooter`, which sizes direct `Button`
   * children. A `type="submit"` button in it still submits the form.
   */
  footer?: (props: { cancel: () => void; submitting: boolean }) => unknown
}>()

const { t } = useI18n()

function submit() {
  if (props.submitting || props.submitDisabled) return
  emit('submit')
}

function cancel() {
  emit('cancel')
  emit('update:open', false)
}
</script>

<template>
  <Sheet :open="props.open" @update:open="emit('update:open', $event)">
    <SheetContent
      v-bind="{ ...$attrs, ...(props.description ? {} : { 'aria-describedby': undefined }) }"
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

      <form
        class="flex min-h-0 flex-1 flex-col"
        :novalidate="props.novalidate"
        @submit.prevent="submit"
      >
        <SheetBody :class="props.bodyClass">
          <slot />
        </SheetBody>
        <SheetFooter>
          <slot name="footer" :cancel="cancel" :submitting="props.submitting">
            <Button
              type="button"
              variant="outline"
              :disabled="props.submitting"
              @click="cancel"
            >
              {{ props.cancelLabel ?? t('common.cancel') }}
            </Button>
            <Button
              type="submit"
              :variant="props.destructive ? 'destructive' : 'default'"
              :disabled="props.submitDisabled"
              :loading="props.submitting"
            >
              {{ props.submitLabel ?? t('common.save') }}
            </Button>
          </slot>
        </SheetFooter>
      </form>
    </SheetContent>
  </Sheet>
</template>
