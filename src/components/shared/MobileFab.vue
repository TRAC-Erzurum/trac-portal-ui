<script setup lang="ts">
import type { Component, HTMLAttributes } from 'vue'
import { Plus } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * The view's create button below `lg`: a round button in the dock slot beside the bottom capsule
 * (`BottomNav`). Listen with `@click`. A page renders at most one.
 */
interface Props {
  /** Accessible name */
  label: string
  icon?: Component
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<Props>(), {
  icon: () => Plus,
})

// The root is a `Teleport`, so listeners such as `@click` are bound to the button by hand.
defineOptions({ inheritAttrs: false })
</script>

<template>
  <Teleport defer to="#mobile-dock">
    <Button
      v-bind="$attrs"
      type="button"
      variant="default"
      size="icon"
      :class="
        cn(
          'size-16 rounded-full p-0 shadow-md transition-[width,height] duration-250 motion-reduce:transition-none group-data-[shrunk=true]/dock:size-12 lg:hidden',
          props.class,
        )
      "
      :aria-label="props.label"
    >
      <component :is="props.icon" class="size-6" aria-hidden="true" />
    </Button>
  </Teleport>
</template>
