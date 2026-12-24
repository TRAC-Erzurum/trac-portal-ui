<script setup lang="ts">
import type { Component } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

export interface TileGridItem {
  key: string
  label: string
  icon: Component
  /** A link tile; without it the tile is a button that emits `select`. */
  to?: RouteLocationRaw
}

/** Grid of equal action tiles with an icon above a short label. */
defineProps<{ items: TileGridItem[]; label: string }>()

const emit = defineEmits<{ select: [key: string] }>()

const TILE_CLASS =
  'w-full h-20 flex flex-col items-center justify-center gap-1 p-1.5 text-center rounded-lg border bg-background hover:bg-muted/50 active:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 transition-colors'
</script>

<template>
  <div class="grid grid-cols-[repeat(auto-fit,minmax(4.5rem,1fr))] gap-2" role="group" :aria-label="label">
    <component
      :is="item.to ? RouterLink : 'button'"
      v-for="item in items"
      :key="item.key"
      v-bind="item.to ? { to: item.to } : { type: 'button' }"
      :class="TILE_CLASS"
      :aria-label="item.label"
      @click="item.to ? undefined : emit('select', item.key)"
    >
      <component :is="item.icon" class="size-5 text-muted-foreground shrink-0" aria-hidden="true" />
      <span class="text-3xs lg:text-xs font-medium leading-tight">{{ item.label }}</span>
    </component>
  </div>
</template>
