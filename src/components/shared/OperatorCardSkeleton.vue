<script setup lang="ts">
import { Card } from '@/components/ui/card'
</script>

<template>
  <Card class="flex-row items-center">
    <div class="size-10 rounded-full bg-muted animate-pulse flex-shrink-0" />
    <div class="flex-1 space-y-2">
      <div class="h-5 w-24 bg-muted animate-pulse rounded-md" />
      <div class="h-4 w-40 bg-muted animate-pulse rounded-md" />
    </div>
  </Card>
</template>
