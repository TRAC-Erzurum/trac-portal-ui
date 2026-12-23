<script setup lang="ts">
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
</script>

<template>
  <Card class="flex-row items-center">
    <Skeleton class="size-10 rounded-full flex-shrink-0" />
    <div class="flex-1 space-y-2">
      <Skeleton class="h-5 w-24" />
      <Skeleton class="h-4 w-40" />
    </div>
  </Card>
</template>
