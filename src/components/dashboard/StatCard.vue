<script setup lang="ts">
import type { Component } from 'vue'
import { SectionHeader } from '@/components/shared'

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

const HEIGHT_CLASS = {
  md: 'h-56 sm:h-60',
  lg: 'h-72 sm:h-80',
} as const
</script>

<template>
  <section class="rounded-lg border border-border/50 bg-background p-4">
    <SectionHeader size="sm" :icon="icon" :title="title">
      <template v-if="$slots.actions" #actions>
        <slot name="actions" />
      </template>
    </SectionHeader>
    <div v-if="loading" class="animate-pulse space-y-2">
      <div class="h-8 w-3/4 rounded-md bg-muted" />
      <div class="h-4 w-1/2 rounded-md bg-muted" />
    </div>
    <div v-else-if="error" class="text-sm text-muted-foreground py-2">
      {{ $t('common.error') }}
    </div>
    <div v-else-if="height" :class="['w-full', HEIGHT_CLASS[height]]">
      <slot />
    </div>
    <slot v-else />
  </section>
</template>
