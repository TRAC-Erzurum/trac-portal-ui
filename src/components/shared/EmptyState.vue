<script setup lang="ts">
import type { Component, HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'

/** Placeholder for a list, section or search that has nothing to show. */
interface Props {
  icon?: Component
  /** Optional heading above the message. Most empty states only need `message`. */
  title?: string
  message?: string
  /** Less padding and a smaller icon, for panels, sheets and cards. */
  compact?: boolean
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<Props>(), {
  icon: undefined,
  title: undefined,
  message: undefined,
  compact: false,
})

defineSlots<{
  /** Message; replaces `message` */
  default?: () => unknown
  /** Button(s) below the message */
  action?: () => unknown
}>()
</script>

<template>
  <div
    data-slot="empty-state"
    :class="cn('text-center text-sm text-muted-foreground', props.compact ? 'py-6' : 'py-8', props.class)"
  >
    <component
      :is="props.icon"
      v-if="props.icon"
      :class="cn('mx-auto mb-2 text-muted-foreground/50', props.compact ? 'size-6' : 'size-8')"
      aria-hidden="true"
    />
    <p v-if="props.title" class="mb-1 font-medium text-foreground">{{ props.title }}</p>
    <div v-if="$slots.default || props.message">
      <slot>{{ props.message }}</slot>
    </div>
    <div v-if="$slots.action" class="mt-3 flex flex-wrap items-center justify-center gap-2 text-foreground">
      <slot name="action" />
    </div>
  </div>
</template>
