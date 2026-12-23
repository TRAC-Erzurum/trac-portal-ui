<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'

/**
 * Filter row of a list page.
 * `stacked`: search above the filters in the left half (NetsPage).
 * `inline`: search and filters in one wrapping row.
 */
interface Props {
  layout?: 'stacked' | 'inline'
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<Props>(), {
  layout: 'stacked',
})

defineSlots<{
  /** A `SearchInput` */
  search?: () => unknown
  /** Filter controls (`Select`, toggles) */
  default?: () => unknown
  /** Page actions on the right, e.g. the create button (`variant="default"`, `hidden lg:inline-flex`) */
  actions?: () => unknown
}>()
</script>

<template>
  <div
    data-slot="filter-bar"
    :class="cn('mb-4 flex flex-col gap-2 lg:flex-row lg:items-start lg:gap-4', props.class)"
  >
    <div
      v-if="props.layout === 'stacked'"
      :class="cn('flex w-full flex-col gap-2 lg:min-w-0', $slots.actions && 'lg:w-1/2')"
    >
      <slot name="search" />
      <div v-if="$slots.default" class="flex flex-wrap items-center gap-2">
        <slot />
      </div>
    </div>
    <div v-else class="flex w-full flex-wrap items-center gap-2 lg:min-w-0 lg:flex-1">
      <div v-if="$slots.search" class="w-full sm:max-w-xs sm:flex-1">
        <slot name="search" />
      </div>
      <slot />
    </div>
    <div
      v-if="$slots.actions"
      :class="cn('flex w-full flex-wrap items-center justify-end gap-2 empty:hidden lg:w-1/2', props.layout === 'inline' && 'lg:w-auto lg:shrink-0')"
    >
      <slot name="actions" />
    </div>
  </div>
</template>
