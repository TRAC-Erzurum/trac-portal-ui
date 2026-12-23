<script setup lang="ts">
import type { Component, HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'

/** Heading row of a page section: muted title with an icon, actions on the right. */
interface Props {
  /** Heading text. Use the default slot instead for rich content. */
  title?: string
  icon?: Component
  /** Heading element; pick the level that fits the page outline. */
  as?: 'h2' | 'h3' | 'h4'
  /** Id of the heading element, for `aria-labelledby` on the section. */
  headingId?: string
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<Props>(), {
  title: undefined,
  icon: undefined,
  as: 'h3',
  headingId: undefined,
})

defineSlots<{
  /** Heading content; replaces `title` */
  default?: () => unknown
  /** Buttons on the right */
  actions?: () => unknown
}>()
</script>

<template>
  <div
    data-slot="section-header"
    :class="cn('mb-4 flex flex-wrap items-center justify-between gap-2', props.class)"
  >
    <component
      :is="props.as"
      :id="props.headingId"
      class="flex min-w-0 items-center gap-2 text-sm font-medium text-muted-foreground"
    >
      <component :is="props.icon" v-if="props.icon" class="size-4 shrink-0" aria-hidden="true" />
      <slot>{{ props.title }}</slot>
    </component>
    <div v-if="$slots.actions" class="flex flex-wrap items-center gap-2">
      <slot name="actions" />
    </div>
  </div>
</template>
