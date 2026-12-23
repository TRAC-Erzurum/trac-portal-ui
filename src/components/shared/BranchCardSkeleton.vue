<script setup lang="ts">
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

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
      <Skeleton class="size-5" />
      <div class="flex-1 space-y-2">
        <Skeleton class="h-5 w-48" />
        <Skeleton class="h-4 w-32" />
      </div>
    </div>
    <div class="flex items-center justify-end pt-1.5 border-t">
      <Skeleton class="h-7 w-16" />
    </div>
  </Card>
</template>
