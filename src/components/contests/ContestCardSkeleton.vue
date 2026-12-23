<script setup lang="ts">
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
</script>

<template>
  <Card>
    <div class="flex items-start justify-between gap-2">
      <div class="flex-1 min-w-0 space-y-2">
        <Skeleton class="h-5 w-48 max-w-full" />
        <Skeleton class="h-4 w-32 max-w-[70%]" />
      </div>
      <Skeleton class="size-5 shrink-0" />
    </div>
    <Skeleton class="mt-3 h-3 w-40 max-w-full" />
    <div class="mt-3 flex items-center gap-2">
      <Skeleton class="h-5 w-16 rounded-full" />
      <Skeleton class="h-3 w-24" />
    </div>
  </Card>
</template>
