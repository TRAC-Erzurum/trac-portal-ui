<script setup lang="ts">
import { Card } from '@/components/ui/card'

interface Props {
  compact?: boolean
}

withDefaults(defineProps<Props>(), {
  compact: false
})
</script>

<template>
  <Card :compact="compact">
    <div class="flex items-start gap-3">
      <div class="size-5 bg-muted animate-pulse rounded-md" />
      <div class="flex-1 space-y-2">
        <div class="h-5 w-48 bg-muted animate-pulse rounded-md" />
        <div class="h-4 w-32 bg-muted animate-pulse rounded-md" />
      </div>
    </div>
    <div class="flex items-center justify-end pt-1.5 border-t">
      <div class="h-7 w-16 bg-muted animate-pulse rounded-md" />
    </div>
  </Card>
</template>
