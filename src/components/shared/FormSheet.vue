<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { useI18n } from 'vue-i18n'
import { Check, X } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

/**
 * Right-hand sheet that holds a form: header, scrollable body and a footer that stays visible.
 * Extra attributes and listeners (e.g. `@open-auto-focus`) go to `SheetContent`.
 */
interface Props {
  open: boolean
  title: string
  description?: string
  /** Width from the `sm` breakpoint: md 28rem, lg 32rem, xl 36rem. Full width below it. */
  size?: 'md' | 'lg' | 'xl'
  /** Defaults to `common.save` */
  submitLabel?: string
  /** Submit label while `submitting`. Defaults to `common.saving` */
  submittingLabel?: string
  /** Defaults to `common.cancel` */
  cancelLabel?: string
  /** Request in progress: disables both footer buttons and ignores further submits. */
  submitting?: boolean
  /** Disables only the submit button, e.g. while the form data loads. */
  submitDisabled?: boolean
  /** Turns off native browser validation; use with `useFormValidation`. */
  novalidate?: boolean
  /** Classes for the scrollable body. */
  bodyClass?: HTMLAttributes['class']
  /** Classes for `SheetContent`. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<Props>(), {
  description: undefined,
  size: 'md',
  submitLabel: undefined,
  submittingLabel: undefined,
  cancelLabel: undefined,
  submitting: false,
  submitDisabled: false,
  novalidate: false,
})

const emit = defineEmits<{
  'update:open': [open: boolean]
  submit: []
  /** The Cancel button was pressed; `update:open` (false) follows. */
  cancel: []
}>()

defineSlots<{
  /** Form fields */
  default?: () => unknown
  /** Replaces the footer buttons. A `type="submit"` button in it still submits the form. */
  footer?: (props: { cancel: () => void; submitting: boolean }) => unknown
}>()

const { t } = useI18n()

const SIZE_CLASS: Record<NonNullable<Props['size']>, string> = {
  md: 'sm:max-w-md',
  lg: 'sm:max-w-lg',
  xl: 'sm:max-w-xl',
}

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
      :class="cn('gap-0 px-4 sm:px-6', SIZE_CLASS[props.size], props.class)"
    >
      <SheetHeader class="shrink-0">
        <SheetTitle>{{ props.title }}</SheetTitle>
        <SheetDescription v-if="props.description">{{ props.description }}</SheetDescription>
      </SheetHeader>

      <form
        class="flex min-h-0 flex-1 flex-col"
        :novalidate="props.novalidate"
        @submit.prevent="submit"
      >
        <div :class="cn('min-h-0 flex-1 space-y-4 overflow-y-auto px-1 py-4', props.bodyClass)">
          <slot />
        </div>
        <div class="trac-sheet-actions -mx-4 shrink-0 border-t bg-background px-4 pb-4 sm:-mx-6 sm:px-6">
          <slot name="footer" :cancel="cancel" :submitting="props.submitting">
            <Button
              type="button"
              variant="outline"
              class="trac-sheet-btn"
              :disabled="props.submitting"
              @click="cancel"
            >
              <X class="mr-2 h-4 w-4" aria-hidden="true" />
              {{ props.cancelLabel ?? t('common.cancel') }}
            </Button>
            <Button
              type="submit"
              class="trac-sheet-btn"
              :disabled="props.submitting || props.submitDisabled"
              :aria-busy="props.submitting || undefined"
            >
              <Check class="mr-2 h-4 w-4" aria-hidden="true" />
              {{ props.submitting ? (props.submittingLabel ?? t('common.saving')) : (props.submitLabel ?? t('common.save')) }}
            </Button>
          </slot>
        </div>
      </form>
    </SheetContent>
  </Sheet>
</template>
