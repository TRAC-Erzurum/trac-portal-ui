<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMediaQuery } from '@vueuse/core'
import { SlidersHorizontal, X } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import DetailSheet from './DetailSheet.vue'
import IconButton from './IconButton.vue'
import StatusBadge from './StatusBadge.vue'
import type { ActiveFilter } from '@/lib/filters'
import { cn } from '@/lib/utils'

/**
 * Filter row of a list page (D39).
 * Wide (`lg` and up): one wrapping row: search, filters (select triggers are `w-45`).
 * Page actions do not go here: use `AppLayout #actions`.
 * Narrow: search plus a "Filters" button that opens a sheet with the filters stacked full width;
 * active filters show as removable chips below.
 * Filters apply immediately. Put filter controls in the default slot without width classes.
 */
interface Props {
  /** Filters that differ from their default; drives the count, the chips and "Clear filters" */
  filters?: ActiveFilter[]
  /** Resets all filters at once; needed when the filters share one model object */
  clearAll?: () => void
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<Props>(), {
  filters: () => [],
  clearAll: undefined,
  class: undefined,
})

const slots = defineSlots<{
  /** A `SearchInput` */
  search?: () => unknown
  /** Filter controls (`Select`, `DateTimePicker`, `SegmentedControl`, toggles) */
  default?: () => unknown
  /** Actions on the right that belong to the filtered list itself; page actions go in `AppLayout #actions` */
  actions?: () => unknown
}>()

const { t } = useI18n()
const isWide = useMediaQuery('(min-width: 1024px)')
const sheetOpen = ref(false)

const filtersLabel = computed(() =>
  props.filters.length > 0
    ? t('common.filtersWithCount', { count: props.filters.length })
    : t('common.filters'),
)

function clearFilters() {
  if (props.clearAll) return props.clearAll()
  for (const filter of props.filters) filter.clear()
}
</script>

<template>
  <div data-slot="filter-bar" :class="cn('mb-4 flex flex-col gap-2', props.class)">
    <div class="flex flex-wrap items-center gap-2 *:data-[slot=select-trigger]:w-45">
      <div v-if="slots.search" class="min-w-60 flex-1">
        <slot name="search" />
      </div>
      <template v-if="slots.default">
        <slot v-if="isWide" />
        <Button v-else variant="outline" :class="!slots.search && 'w-full'" @click="sheetOpen = true">
          <SlidersHorizontal class="size-4" />
          {{ filtersLabel }}
        </Button>
      </template>
      <div v-if="slots.actions && isWide" class="ml-auto flex flex-wrap items-center gap-2">
        <slot name="actions" />
      </div>
    </div>

    <div v-if="!isWide && props.filters.length > 0" class="flex flex-wrap gap-2">
      <StatusBadge v-for="filter in props.filters" :key="filter.key">
        {{ filter.label }}
        <IconButton
          size="icon-xs"
          :label="t('common.removeFilter', { label: filter.label })"
          class="-my-1 -mr-1.5"
          @click="filter.clear()"
        >
          <X />
        </IconButton>
      </StatusBadge>
    </div>

    <div v-if="slots.actions && !isWide" class="flex flex-wrap items-center justify-end gap-2 empty:hidden">
      <slot name="actions" />
    </div>

    <DetailSheet
      v-if="slots.default && !isWide"
      v-model:open="sheetOpen"
      :title="t('common.filters')"
      size="sm"
      body-class="flex flex-col gap-4 *:w-full!"
    >
      <slot />
      <template #footer="{ close }">
        <Button variant="outline" class="mr-auto" :disabled="props.filters.length === 0" @click="clearFilters">
          {{ t('common.clearFilters') }}
        </Button>
        <Button variant="default" @click="close">{{ t('common.close') }}</Button>
      </template>
    </DetailSheet>
  </div>
</template>

