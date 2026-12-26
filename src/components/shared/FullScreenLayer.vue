<script setup lang="ts">
defineProps<{ open: boolean; label: string }>()
defineEmits<{ 'close-request': [] }>()
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      role="dialog"
      :aria-label="label"
      tabindex="-1"
      class="fixed inset-0 z-[920] flex h-dvh flex-col bg-background"
      @keydown.esc="$emit('close-request')"
    >
      <slot />
    </div>
  </Teleport>
</template>
