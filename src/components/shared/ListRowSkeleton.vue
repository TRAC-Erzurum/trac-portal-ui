<script setup lang="ts">
import { Skeleton } from '@/components/ui/skeleton'

/** Loading state of a list (D65): rows with the paddings and divider of `ListRow`. */
interface Props {
  count?: number
  /** Placeholder for the preview of a media row */
  media?: 'left' | 'right'
}

const props = withDefaults(defineProps<Props>(), { count: 6, media: undefined })
</script>

<template>
  <div data-slot="list-row-skeleton" aria-hidden="true">
    <div v-for="n in props.count" :key="n" class="flex items-center gap-3 border-b border-border px-1.5 py-3">
      <Skeleton v-if="props.media === 'left'" class="h-13.5 w-18 shrink-0 lg:h-18 lg:w-24" />
      <div class="flex min-w-0 flex-1 flex-col gap-2">
        <Skeleton class="h-4 w-1/2 max-w-60" />
        <Skeleton class="h-3 w-2/3 max-w-80" />
      </div>
      <div v-for="i in 2" :key="i" class="hidden w-24 flex-col gap-1.5 sm:flex">
        <Skeleton class="h-2.5 w-10" />
        <Skeleton class="h-4 w-16" />
      </div>
      <Skeleton v-if="props.media === 'right'" class="size-16 shrink-0" />
    </div>
  </div>
</template>
