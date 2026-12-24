<script setup lang="ts">
import { TONE_DOT_CLASS, TONE_TEXT_CLASS, type Tone } from '@/lib/tone'
import { cn } from '@/lib/utils'

/** Status in a list row (D56): 8px dot and label in the tone color, no background or border. */
interface Props {
  tone?: Tone
}

const props = withDefaults(defineProps<Props>(), { tone: 'neutral' })

defineSlots<{ default: () => unknown }>()
</script>

<template>
  <span
    data-slot="status-dot"
    :class="cn('inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium', TONE_TEXT_CLASS[props.tone])"
  >
    <span :class="cn('size-2 shrink-0 rounded-full', TONE_DOT_CLASS[props.tone])" aria-hidden="true" />
    <slot />
  </span>
</template>
