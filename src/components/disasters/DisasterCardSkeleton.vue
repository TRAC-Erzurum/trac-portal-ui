<script setup lang="ts">
import { Card } from '@/components/ui/card'
</script>

<template>
  <Card>
    <div class="flex items-start gap-3">
      <div class="mt-0.5 size-5 rounded-md bg-muted animate-pulse shrink-0" />
      <div class="flex-1 min-w-0 space-y-2">
        <div class="h-5 w-48 max-w-full bg-muted animate-pulse rounded-md" />
        <div class="h-4 w-32 max-w-[70%] bg-muted animate-pulse rounded-md" />
      </div>
    </div>
    <div class="flex items-center justify-between gap-2 pt-2 border-t">
      <div class="h-4 w-24 bg-muted animate-pulse rounded-md" />
      <div class="h-7 w-16 bg-muted animate-pulse rounded-md" />
    </div>
  </Card>
</template>
