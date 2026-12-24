<!--
  Progress toward a whole-number target: one segment per unit, a continuous bar above 30.

  <ProgressBar :value="4" :max="10" :label="t('...')" />
-->
<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  value: number
  max: number
  /** Accessible name */
  label: string
}>()

const MAX_SEGMENTS = 30
const filled = computed(() => Math.max(0, Math.min(props.value, props.max)))
</script>

<template>
  <div
    role="progressbar"
    :aria-label="props.label"
    :aria-valuenow="filled"
    aria-valuemin="0"
    :aria-valuemax="props.max"
    class="w-full"
  >
    <div v-if="props.max <= MAX_SEGMENTS" class="flex h-2 gap-0.5" aria-hidden="true">
      <span
        v-for="i in props.max"
        :key="i"
        class="min-w-0 flex-1 rounded-sm"
        :class="i <= filled ? 'bg-primary' : 'bg-muted'"
      />
    </div>
    <div v-else class="h-2 overflow-hidden rounded-sm bg-muted" aria-hidden="true">
      <div class="h-full bg-primary" :style="{ width: `${(filled / props.max) * 100}%` }" />
    </div>
  </div>
</template>
