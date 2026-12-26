<script setup lang="ts">
import { computed, ref, type HTMLAttributes } from 'vue'
import { useI18n } from 'vue-i18n'
import { useElementSize, useMediaQuery } from '@vueuse/core'
import { Search, SlidersHorizontal, X } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import DetailSheet from './DetailSheet.vue'
import IconButton from './IconButton.vue'
import ToolbarFilter from './ToolbarFilter.vue'
import { useFormat } from '@/composables/useFormat'
import { filterReset, isFilterActive, matchingDatePreset, multiValues, type ListFilter } from '@/lib/filters'
import { cn } from '@/lib/utils'

/**
 * Search and filters of a list in one bordered bar (#182, D59, D61).
 * Below `lg` the filters live in a bottom Sheet; from `lg` up, filters with `collapses` move there
 * when the bar is narrower than 720px. Every change applies at once. Page actions (create,
 * import) do not go here.
 */
interface Props {
  /** Search text; omit for a list without search */
  search?: string
  searchPlaceholder?: string
  /** In bar order */
  filters?: ListFilter[]
  /** For the Sheet's "Show N entries" button */
  total?: number
  /** Plural noun after the total, e.g. `t('logbook.nameEntity')` */
  entity?: string
  /** Replaces "Show N entries" for lists without a total */
  sheetCloseLabel?: string
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<Props>(), {
  search: undefined,
  searchPlaceholder: undefined,
  filters: () => [],
  total: 0,
  entity: '',
  sheetCloseLabel: undefined,
  class: undefined,
})

const emit = defineEmits<{
  'update:search': [value: string]
  /** Query changes of one or more filters; pass to `useListQuery().set` */
  change: [values: Record<string, string>]
}>()

const { t } = useI18n()
const format = useFormat()
const isWide = useMediaQuery('(min-width: 1024px)')
const root = ref<HTMLElement>()
const { width } = useElementSize(root)
const sheetOpen = ref(false)

const isNarrowBar = computed(() => width.value > 0 && width.value < 720)

/** Filters that are not in the bar: all below `lg`, the `collapses` ones in a narrow bar. */
const hidden = computed(() => {
  if (!isWide.value) return props.filters
  return isNarrowBar.value ? props.filters.filter((f) => f.collapses) : []
})
const inBar = computed(() => props.filters.filter((f) => !hidden.value.includes(f)))
const tokens = computed(() => hidden.value.filter(isFilterActive))
const hasActive = computed(() => props.filters.some(isFilterActive))

function valueLabel(filter: ListFilter): string {
  if (filter.type === 'multi') {
    const values = multiValues(filter.value)
    if (values.length > 1) return t('list.selectedCount', { count: values.length })
  }
  if (filter.type !== 'date-range') {
    return filter.options.find((o) => o.value === filter.value)?.label ?? filter.value
  }
  const preset = matchingDatePreset(filter.from, filter.to)
  if (preset) return t(`list.date.${preset}`)
  return `${filter.from ? format.date(filter.from) : '…'} – ${filter.to ? format.date(filter.to) : '…'}`
}

function clearAll() {
  emit('change', Object.assign({}, ...props.filters.map(filterReset)) as Record<string, string>)
}
</script>

<template>
  <div ref="root" data-slot="list-toolbar" :class="cn('flex flex-col gap-2', props.class)">
    <div class="flex h-10 items-stretch rounded-md border border-input bg-card">
      <div v-if="props.search !== undefined" class="flex min-w-32 flex-1 items-center gap-2 rounded-l-md px-3 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring has-[input:focus-visible]:ring-inset">
        <Search class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          :value="props.search"
          type="text"
          enterkeyhint="search"
          :placeholder="props.searchPlaceholder"
          :aria-label="props.searchPlaceholder ?? t('common.search')"
          class="h-full w-full min-w-0 bg-transparent text-base outline-hidden placeholder:text-muted-foreground md:text-sm"
          @input="emit('update:search', ($event.target as HTMLInputElement).value)"
        >
        <IconButton
          v-if="props.search"
          size="icon-xs"
          class="shrink-0"
          :label="t('common.clearSearch')"
          @click="emit('update:search', '')"
        >
          <X />
        </IconButton>
      </div>
      <div v-else class="flex-1" />

      <ToolbarFilter
        v-for="filter in inBar"
        :key="filter.key"
        :filter="filter"
        @change="emit('change', $event)"
      />

      <button
        v-if="hidden.length"
        type="button"
        :aria-label="t('list.openFilters')"
        aria-haspopup="dialog"
        class="relative flex w-10 shrink-0 items-center justify-center rounded-r-md border-l border-border outline-hidden hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        @click="sheetOpen = true"
      >
        <SlidersHorizontal class="size-4" aria-hidden="true" />
        <span
          v-if="tokens.length"
          class="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full bg-primary text-3xs font-semibold text-primary-foreground"
        >{{ tokens.length }}</span>
      </button>
    </div>

    <div v-if="tokens.length" class="flex flex-wrap items-center gap-2">
      <span v-for="filter in tokens" :key="filter.key" class="inline-flex h-7 max-w-full items-center gap-1 rounded-sm border border-outline-edge bg-card px-2 font-heading text-xs">
        <span class="whitespace-nowrap">{{ filter.label }}</span>
        <b class="truncate">{{ valueLabel(filter) }}</b>
        <IconButton
          size="icon-xs"
          class="-mr-1.5 shrink-0"
          :label="t('list.clearFilter', { label: filter.label })"
          @click="emit('change', filterReset(filter))"
        >
          <X />
        </IconButton>
      </span>
      <Button v-if="tokens.length > 1" variant="link" size="sm" @click="clearAll">{{ t('list.clear') }}</Button>
    </div>

    <DetailSheet
      v-if="hidden.length"
      v-model:open="sheetOpen"
      :title="t('list.filters')"
      side="bottom"
      class="h-auto max-h-[85dvh] before:mx-auto before:mt-2 before:h-1 before:w-10 before:shrink-0 before:rounded-full before:bg-muted-foreground/30"
      body-class="flex flex-col gap-4"
    >
      <template v-if="hasActive" #header-actions>
        <Button variant="link" size="sm" class="mr-8" @click="clearAll">{{ t('list.clear') }}</Button>
      </template>
      <ToolbarFilter
        v-for="filter in props.filters"
        :key="filter.key"
        :filter="filter"
        variant="section"
        @change="emit('change', $event)"
      />
      <template #footer="{ close }">
        <Button @click="close">
          {{ props.sheetCloseLabel ?? t('list.showResults', { count: props.total, entity: props.entity }) }}
        </Button>
      </template>
    </DetailSheet>
  </div>
</template>
