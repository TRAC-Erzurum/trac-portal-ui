<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { ChevronRight } from 'lucide-vue-next'
import type { Component, PropType } from 'vue'
import { SectionHeader } from '@/components/shared'
import { Button } from '@/components/ui/button'

defineProps({
  icon: {
    type: [Object, Function] as PropType<Component>,
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  to: {
    type: [String, Object] as PropType<RouteLocationRaw>,
    required: true,
  },
  buttonText: {
    type: String,
    required: true,
  },
})
</script>

<template>
  <section class="space-y-3">
    <SectionHeader :icon="icon" :title="title" class="mb-3">
      <template #actions>
        <RouterLink :to="to">
          <Button variant="outline" size="sm" class="gap-1.5">
            {{ buttonText }}
            <ChevronRight class="h-4 w-4" aria-hidden="true" />
          </Button>
        </RouterLink>
      </template>
    </SectionHeader>
    <slot />
  </section>
</template>
