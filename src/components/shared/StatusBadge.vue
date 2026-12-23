<script setup lang="ts">
import type { Component, HTMLAttributes } from 'vue'
import { Primitive } from 'reka-ui'
import { TONE_BADGE_CLASS, TONE_DOT_CLASS, type Tone } from '@/lib/tone'
import { cn } from '@/lib/utils'

/**
 * Pill with a status, role or short label. Use a tone from `@/lib/status-tones` for domain statuses.
 * For a badge that links somewhere set `as="a"` or `:as="RouterLink"`; extra attributes pass through.
 */
interface Props {
  tone?: Tone
  /** `sm`: dense card chips (10px text). `md`: default (12px text). */
  size?: 'sm' | 'md'
  /** Shows a solid dot before the label. The `icon` slot replaces it. */
  dot?: boolean
  as?: string | Component
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<Props>(), {
  tone: 'neutral',
  size: 'md',
  dot: false,
  as: 'span',
})

defineSlots<{
  /** Label */
  default?: () => unknown
  /** Leading icon; sized by the badge */
  icon?: () => unknown
}>()
</script>

<template>
  <Primitive
    :as="props.as"
    data-slot="status-badge"
    :class="cn(
      'inline-flex w-fit items-center gap-1 rounded-full py-0.5 font-medium [&_svg]:shrink-0',
      props.size === 'sm' ? 'px-1.5 text-3xs [&_svg]:size-3.5' : 'px-2 text-xs [&_svg]:size-3.5',
      props.as !== 'span' && 'underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring',
      TONE_BADGE_CLASS[props.tone],
      props.class,
    )"
  >
    <slot name="icon">
      <span
        v-if="props.dot"
        aria-hidden="true"
        :class="cn('shrink-0 rounded-full', props.size === 'sm' ? 'size-1' : 'size-1.5', TONE_DOT_CLASS[props.tone])"
      />
    </slot>
    <slot />
  </Primitive>
</template>
