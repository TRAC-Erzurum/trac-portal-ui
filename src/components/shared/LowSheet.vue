<script setup lang="ts">
defineProps<{ open: boolean; title: string; description?: string; desktopPanel?: boolean }>()
defineEmits<{ 'update:open': [value: boolean]; resize: [height: number] }>()
</script>

<template>
  <Teleport to="body">
    <div v-if="open" role="dialog" :aria-label="title" class="fixed inset-x-0 bottom-0 z-[930] border-t bg-background p-4">
      <p>{{ title }}</p>
      <p v-if="description">{{ description }}</p>
      <slot />
      <slot name="footer" />
    </div>
  </Teleport>
</template>
