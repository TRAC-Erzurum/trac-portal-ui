<script setup lang="ts">
import { computed, useId, type HTMLAttributes } from 'vue'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

/** Attributes for the control: `<Input v-bind="field" />`. */
interface FieldAttrs {
  id: string
  class: string | undefined
  'aria-describedby': string | undefined
  'aria-invalid': true | undefined
  'aria-required': true | undefined
}

/** Label, control, hint and error of one form field. The error replaces the hint. */
interface Props {
  label?: string
  /** Id of the control. Generated when omitted. */
  id?: string
  /** Shows the required mark and sets `aria-required`. Does not add native validation. */
  required?: boolean
  hint?: string
  /** Error text. A non-empty value puts the field in the invalid state. */
  error?: string | null
  /**
   * For a set of controls without a single focusable input (radio cards, toggles, checkboxes).
   * The wrapper becomes a labelled `role="group"` and the label no longer points to one control.
   */
  group?: boolean
  /** For a checkbox or switch: the control comes first and the label sits beside it. */
  inline?: boolean
  labelClass?: HTMLAttributes['class']
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<Props>(), {
  label: undefined,
  id: undefined,
  required: false,
  hint: undefined,
  error: undefined,
  group: false,
  inline: false,
})

const emit = defineEmits<{
  /** Focus left the field: its control, or every control of a group. Mark the field touched here. */
  blur: [event: FocusEvent]
}>()

function onFocusOut(event: FocusEvent) {
  const root = event.currentTarget as HTMLElement
  const next = event.relatedTarget as Node | null
  if (next && root.contains(next)) return
  emit('blur', event)
}

const slots = defineSlots<{
  /** The control. Bind `field` to it, or use the single values for controls with their own props. */
  default?: (props: {
    field: FieldAttrs
    id: string
    labelId: string
    describedBy: string | undefined
    invalid: boolean
  }) => unknown
  /** Label content; replaces `label` */
  label?: () => unknown
  /** Hint content; replaces `hint` */
  hint?: () => unknown
}>()

const generatedId = useId()
const controlId = computed(() => props.id ?? `field-${generatedId}`)
const labelId = computed(() => `${controlId.value}-label`)
const hintId = computed(() => `${controlId.value}-hint`)
const errorId = computed(() => `${controlId.value}-error`)

const invalid = computed(() => !!props.error)

// `slots` is not reactive, so a `computed` would miss a slot that is added or removed later.
// These run on every render, and Vue re-renders the field when its set of slots changes.
const hasLabel = () => !!props.label || !!slots.label
const hasHint = () => !!props.hint || !!slots.hint

function describedBy(): string | undefined {
  // The error replaces the hint in the same place.
  if (invalid.value) return errorId.value
  return hasHint() ? hintId.value : undefined
}

function field(): FieldAttrs {
  return {
    id: controlId.value,
    class: invalid.value ? 'border-destructive' : undefined,
    'aria-describedby': describedBy(),
    'aria-invalid': invalid.value || undefined,
    'aria-required': props.required || undefined,
  }
}
</script>

<template>
  <div
    data-slot="form-field"
    :data-invalid="invalid || undefined"
    @focusout="onFocusOut"
    :role="props.group ? 'group' : undefined"
    :aria-labelledby="props.group && hasLabel() ? labelId : undefined"
    :aria-describedby="props.group ? describedBy() : undefined"
    :class="cn('space-y-2', props.class)"
  >
    <div v-if="props.inline" class="flex items-center gap-2">
      <slot
        :id="controlId"
        :field="field()"
        :label-id="labelId"
        :described-by="describedBy()"
        :invalid="invalid"
      />
      <Label
        v-if="hasLabel()"
        :id="labelId"
        :for="controlId"
        :class="cn('cursor-pointer gap-1 font-normal', props.labelClass)"
      >
        <slot name="label">{{ props.label }}</slot>
        <span v-if="props.required" class="text-destructive" aria-hidden="true">*</span>
      </Label>
    </div>
    <template v-else>
      <Label
        v-if="hasLabel()"
        :id="labelId"
        :as="props.group ? 'span' : 'label'"
        :for="props.group ? undefined : controlId"
        :class="cn('gap-1', props.labelClass)"
      >
        <slot name="label">{{ props.label }}</slot>
        <span v-if="props.required" class="text-destructive" aria-hidden="true">*</span>
      </Label>
      <slot
        :id="controlId"
        :field="field()"
        :label-id="labelId"
        :described-by="describedBy()"
        :invalid="invalid"
      />
    </template>
    <p v-if="invalid" :id="errorId" class="text-xs text-destructive">{{ props.error }}</p>
    <p v-else-if="hasHint()" :id="hintId" class="text-xs text-muted-foreground">
      <slot name="hint">{{ props.hint }}</slot>
    </p>
  </div>
</template>
