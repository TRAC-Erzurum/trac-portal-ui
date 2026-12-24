<script setup lang="ts">
defineProps<{
  title: string
  subtitle?: string
}>()
</script>

<template>
  <header class="mb-6">
    <h1 class="font-heading text-3xl font-bold leading-tight border-b-2 border-foreground pb-2 break-words">
      {{ title }}
    </h1>
    <p v-if="subtitle" class="mt-1 text-muted-foreground break-words">{{ subtitle }}</p>
  </header>
</template>
