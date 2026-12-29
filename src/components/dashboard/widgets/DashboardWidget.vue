<script setup lang="ts">
import { SectionHeader } from '@/components/shared'
import { type Component, type PropType } from 'vue'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ChevronRight } from 'lucide-vue-next'
import type { RouteLocationRaw } from 'vue-router'

interface ActionConfig {
  to?: RouteLocationRaw
  click?: () => void
  text: string
}

defineProps({
  icon: {
    type: [Object, Function] as PropType<Component>,
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  action: {
    type: Object as PropType<ActionConfig>,
    default: null,
  },
})

defineSlots<{
  default(): unknown
  footer?(): unknown
}>()
</script>

<template>
  <!-- Header and body draw their own padding, so the card has none. -->
  <Card class="gap-0 overflow-hidden p-0">
    <div class="px-3 py-2 border-b flex items-center justify-between gap-2 shrink-0">
      <SectionHeader size="sm" :icon="icon" :title="title" class="mb-0 min-w-0" />
      <div v-if="action" class="shrink-0">
        <Button v-if="action.to" as-child variant="outline" size="sm">
          <RouterLink :to="action.to">
            {{ action.text }}
            <ChevronRight class="size-4" aria-hidden="true" />
          </RouterLink>
        </Button>
        <Button v-else-if="action.click" variant="outline" size="sm" @click="action.click">
          {{ action.text }}
          <ChevronRight class="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
    <div class="min-h-0 overflow-hidden">
      <slot />
    </div>
    <slot name="footer" />
    <!-- Takes the extra height of a stretched card, unless the footer does. -->
    <div v-if="!$slots.footer" data-grow class="flex-1" />
  </Card>
</template>
