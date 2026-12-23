<script setup lang="ts">
import type { Component } from 'vue'
import { SectionHeader } from '@/components/shared'

interface Props {
  title: string
  loading?: boolean
  error?: boolean
  icon?: Component
}

withDefaults(defineProps<Props>(), {
  loading: false,
  error: false,
})
</script>

<template>
  <section class="rounded-lg border border-border/50 bg-background p-4">
    <SectionHeader :icon="icon" :title="title">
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
    <slot v-else />
  </section>
</template>
