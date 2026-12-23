<script setup lang="ts">
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
</script>

<template>
  <Card>
    <div class="flex items-start gap-3">
      <Skeleton class="mt-0.5 size-5 shrink-0" />
      <div class="flex-1 min-w-0 space-y-2">
        <Skeleton class="h-5 w-48 max-w-full" />
        <Skeleton class="h-4 w-32 max-w-[70%]" />
      </div>
    </div>
    <div class="flex items-center justify-between gap-2 pt-2 border-t">
      <Skeleton class="h-4 w-24" />
      <Skeleton class="h-7 w-16" />
    </div>
  </Card>
</template>
