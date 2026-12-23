<script setup lang="ts">
import type { Component } from 'vue'
import { SectionHeader } from '@/components/shared'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import EmptyState from '@/components/shared/EmptyState.vue'

interface Props {
  title: string
  loading?: boolean
  error?: boolean
  icon?: Component
  /** Fixed body height for a chart: `md` for bar and line charts, `lg` for heatmaps. */
  height?: 'md' | 'lg'
}

withDefaults(defineProps<Props>(), {
  loading: false,
  error: false,
  height: undefined,
})

defineEmits<{ retry: [] }>()

const HEIGHT_CLASS = {
  md: 'h-56 sm:h-60',
  lg: 'h-72 sm:h-80',
} as const
</script>

<template>
  <Card as="section">
    <SectionHeader size="sm" :icon="icon" :title="title">
      <template v-if="$slots.actions" #actions>
        <slot name="actions" />
      </template>
    </SectionHeader>
    <div v-if="loading" class="space-y-2">
      <Skeleton class="h-8 w-3/4" />
      <Skeleton class="h-4 w-1/2" />
    </div>
    <EmptyState v-else-if="error" compact variant="error" @retry="$emit('retry')" />
    <div v-else-if="height" :class="['w-full', HEIGHT_CLASS[height]]">
      <slot />
    </div>
    <slot v-else />
  </Card>
</template>
