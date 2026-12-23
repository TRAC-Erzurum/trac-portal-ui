<script setup lang="ts">
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'

/** Loading state of a detail page: a header (title, subtitle, info grid) followed by section blocks. */
interface Props {
  /** Number of section blocks under the header. */
  sections?: number
}

withDefaults(defineProps<Props>(), {
  sections: 2,
})
</script>

<template>
  <div class="space-y-6" aria-busy="true">
    <div class="space-y-3">
      <Skeleton class="h-8 w-64 max-w-full" />
      <Skeleton class="h-4 w-48 max-w-full" />
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-y-4 gap-x-8">
      <div v-for="i in 3" :key="i" class="space-y-2">
        <Skeleton class="h-3 w-20" />
        <Skeleton class="h-5 w-32 max-w-full" />
      </div>
    </div>
    <template v-for="i in sections" :key="i">
      <Separator class="my-8" />
      <section class="space-y-4">
        <Skeleton class="h-6 w-40" />
        <Skeleton class="h-32 w-full rounded-lg" />
      </section>
    </template>
  </div>
</template>
