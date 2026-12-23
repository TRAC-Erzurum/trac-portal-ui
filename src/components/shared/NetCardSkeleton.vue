<script setup lang="ts">
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

interface Props {
  compact?: boolean
}

withDefaults(defineProps<Props>(), {
  compact: false,
})
</script>

<template>
  <Card :compact="compact">
    <template v-if="compact">
      <Skeleton class="h-5 w-40 max-w-full" />
      <Skeleton class="h-4 w-32 max-w-[70%]" />
    </template>
    <template v-else>
      <div class="flex items-start gap-3">
        <Skeleton class="mt-0.5 size-2.5 rounded-full shrink-0" />
        <div class="flex-1 min-w-0 space-y-2">
          <Skeleton class="h-5 w-48 max-w-full" />
          <Skeleton class="h-4 w-32 max-w-[70%]" />
        </div>
      </div>
      <div class="flex items-center justify-between gap-2 pt-2 border-t">
        <Skeleton class="h-7 w-28" />
        <Skeleton class="h-7 w-16" />
      </div>
    </template>
  </Card>
</template>
