<script setup lang="ts">
import type { Component, HTMLAttributes } from 'vue'
import { Plus } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** Floating create button, visible below `lg` only. Listen with `@click`. */
interface Props {
  /** Accessible name and tooltip */
  label: string
  icon?: Component
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<Props>(), {
  icon: () => Plus,
})
</script>

<template>
  <Button
    type="button"
    variant="outline"
    size="icon"
    :class="cn('fixed bottom-20 right-4 z-40 size-14 rounded-full bg-background p-0 shadow-md lg:hidden', props.class)"
    :aria-label="props.label"
    :title="props.label"
  >
    <component :is="props.icon" class="size-6" aria-hidden="true" />
  </Button>
</template>
