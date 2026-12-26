<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { createReusableTemplate } from '@vueuse/core'
import { ArrowUpDown, Check, ChevronDown, X } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { DateTimePicker } from '@/components/ui/date-time-picker'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import IconButton from './IconButton.vue'
import SearchInput from './SearchInput.vue'
import { useFormat } from '@/composables/useFormat'
import {
  DATE_PRESETS,
  datePresetRange,
  filterReset,
  isFilterActive,
  matchingDatePreset,
  multiValues,
  type DatePreset,
  type FilterOption,
  type ListFilter,
} from '@/lib/filters'
import { matchesTurkishSearch } from '@/lib/turkish-search'
import { cn } from '@/lib/utils'

/**
 * One filter of a list, or its sort control (#182, D58, D60, D61). Used by `ListToolbar` and
 * `ListCountLine`; pages do not render it directly.
 * - `bar`: toolbar segment that opens a popover
 * - `section`: titled block inside the filter Sheet
 * - `sort`: text button for the count line
 */
interface Props {
  filter: ListFilter
  variant?: 'bar' | 'section' | 'sort'
}

const props = withDefaults(defineProps<Props>(), { variant: 'bar' })

const emit = defineEmits<{
  /** Query changes, e.g. `{ status: 'UNCONFIRMED' }` or `{ from: '...', to: '...' }` */
  change: [values: Record<string, string>]
}>()

/** Lists longer than this get a local search box; the Sheet shows the first `SHEET_VISIBLE`. */
const LONG_LIST = 8
const SHEET_VISIBLE = 6

const { t } = useI18n()
const format = useFormat()
const [DefineOptions, ReuseOptions] = createReusableTemplate()

const open = ref(false)
const search = ref('')
const showAll = ref(false)
const customOpen = ref(false)
const customFrom = ref('')
const customTo = ref('')
const root = ref<HTMLElement>()
const panel = ref<HTMLElement>()

const isActive = computed(() => isFilterActive(props.filter))

const isMulti = computed(() => props.filter.type === 'multi')
const remoteSearch = computed(() => (props.filter.type === 'date-range' ? undefined : props.filter.onSearch))

function isSelected(value: string): boolean {
  const filter = props.filter
  if (filter.type !== 'multi') return value === selected.value
  return value === '' ? !filter.value : multiValues(filter.value).includes(value)
}

const selected = computed(() => {
  const filter = props.filter
  if (filter.type !== 'date-range') return filter.value
  if (customOpen.value) return 'custom'
  if (!filter.from && !filter.to) return ''
  return matchingDatePreset(filter.from, filter.to) ?? 'custom'
})

const allOptions = computed<FilterOption[]>(() => {
  if (props.filter.type !== 'date-range') return props.filter.options
  return [
    { value: '', label: t('list.all') },
    ...DATE_PRESETS.map((preset) => ({ value: preset, label: t(`list.date.${preset}`) })),
    { value: 'custom', label: t('list.date.custom') },
  ]
})

const isLong = computed(
  () =>
    !!remoteSearch.value ||
    (props.filter.type !== 'date-range' && allOptions.value.filter((o) => o.value !== '').length > LONG_LIST),
)

const matching = computed(() =>
  search.value && !remoteSearch.value
    ? allOptions.value.filter((o) => matchesTurkishSearch(o.label, search.value))
    : allOptions.value,
)

const truncated = computed(
  () => props.variant === 'section' && isLong.value && !remoteSearch.value && !showAll.value && !search.value,
)

const visible = computed(() => {
  if (!truncated.value) return matching.value
  // The "all" row does not count, and the selected value is never hidden.
  const head = matching.value.slice(0, SHEET_VISIBLE + (matching.value[0]?.value === '' ? 1 : 0))
  return [...head, ...matching.value.filter((o) => !head.includes(o) && isSelected(o.value))]
})

/** The radio that Tab reaches: the selected one, else the first. */
const tabStop = computed(() =>
  visible.value.some((o) => o.value === selected.value) ? selected.value : visible.value[0]?.value,
)

function day(value: string) {
  return value ? format.date(value) : '…'
}

const valueLabel = computed(() => {
  const filter = props.filter
  if (filter.type === 'multi') {
    const values = multiValues(filter.value)
    if (values.length > 1) return t('list.selectedCount', { count: values.length })
  }
  if (filter.type !== 'date-range') {
    return filter.options.find((o) => o.value === filter.value)?.label ?? filter.value
  }
  const preset = matchingDatePreset(filter.from, filter.to)
  return preset ? t(`list.date.${preset}`) : `${day(filter.from)} – ${day(filter.to)}`
})

/** "Durum: Aktif" in the muted style while a filter with a non-"all" default is unchanged. */
const showsDefault = computed(
  () => !isActive.value && props.filter.type !== 'date-range' && !!props.filter.defaultValue,
)

function emitRange(from: string, to: string) {
  const filter = props.filter
  if (filter.type !== 'date-range') return
  emit('change', { [filter.fromKey ?? 'from']: from, [filter.toKey ?? 'to']: to })
}

function select(value: string) {
  const filter = props.filter
  if (filter.type === 'date-range') {
    if (value === 'custom') {
      customFrom.value = filter.from
      customTo.value = filter.to
      customOpen.value = true
      return
    }
    customOpen.value = false
    if (value === '') emit('change', filterReset(filter))
    else {
      const range = datePresetRange(value as DatePreset)
      emitRange(range.from, range.to)
    }
  } else if (filter.type === 'multi') {
    // Stays open so several values can be picked; "all" clears.
    const values = multiValues(filter.value)
    const next = values.includes(value) ? values.filter((v) => v !== value) : [...values, value]
    emit('change', { [filter.key]: value === '' ? '' : next.join(',') })
    return
  } else {
    emit('change', { [filter.key]: value })
  }
  open.value = false
}

function applyCustom() {
  emitRange(customFrom.value, customTo.value)
  customOpen.value = false
  open.value = false
}

function clear() {
  emit('change', filterReset(props.filter))
  customOpen.value = false
  open.value = false
}

/** Removes only this filter from the bar and keeps keyboard focus on its trigger. */
function clearFromBar() {
  clear()
  root.value?.querySelector<HTMLElement>('[data-filter-trigger]')?.focus()
}

watch(search, (value) => remoteSearch.value?.(value))

function onOpenChange(value: boolean) {
  open.value = value
  search.value = ''
  customOpen.value = false
}

function onOpenAutoFocus(event: Event) {
  const target = panel.value?.querySelector<HTMLElement>('input') ?? panel.value?.querySelector<HTMLElement>('[role="radio"][tabindex="0"], [role="checkbox"]')
  if (!target) return
  event.preventDefault()
  target.focus()
}

/** Arrows move focus only; Enter/Space select (selecting closes the popover). */
function onKeydown(event: KeyboardEvent) {
  const group = event.currentTarget as HTMLElement
  const radios = Array.from(group.querySelectorAll<HTMLElement>('[role="radio"]'))
  const index = radios.indexOf(document.activeElement as HTMLElement)
  let next: number
  if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (index + 1) % radios.length
  else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (index - 1 + radios.length) % radios.length
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = radios.length - 1
  else return
  event.preventDefault()
  radios[next]?.focus()
}
</script>

<template>
  <DefineOptions>
    <SearchInput
      v-if="isLong"
      v-model="search"
      :placeholder="t('list.searchIn', { label: filter.label })"
      class="mb-1"
    />
    <div :role="isMulti ? 'group' : 'radiogroup'" :aria-label="filter.label" class="flex flex-col" @keydown="onKeydown">
      <button
        v-for="option in visible"
        :key="option.value"
        type="button"
        :role="isMulti ? 'checkbox' : 'radio'"
        :aria-checked="isSelected(option.value)"
        :tabindex="isMulti || option.value === tabStop ? 0 : -1"
        :class="cn(
          'flex w-full items-center gap-2 rounded-md px-2 text-left text-sm outline-hidden hover:bg-accent focus-visible:bg-accent',
          variant === 'section' ? 'h-11' : 'min-h-8 py-1.5',
          option.count === 0 && 'opacity-50',
        )"
        @click="select(option.value)"
      >
        <span
          v-if="isMulti"
          :class="cn('flex size-4 shrink-0 items-center justify-center rounded-sm border', isSelected(option.value) ? 'border-primary bg-primary text-primary-foreground' : 'border-input')"
          aria-hidden="true"
        >
          <Check v-if="isSelected(option.value)" class="size-3" />
        </span>
        <span
          v-else
          :class="cn('flex size-4 shrink-0 items-center justify-center rounded-full border', isSelected(option.value) ? 'border-primary' : 'border-input')"
          aria-hidden="true"
        >
          <span v-if="isSelected(option.value)" class="size-2 rounded-full bg-primary" />
        </span>
        <span class="min-w-0 flex-1 truncate">{{ option.label }}</span>
        <span v-if="option.count !== undefined" class="font-mono text-muted-foreground tabular-nums">{{ option.count }}</span>
      </button>
    </div>
    <p v-if="!visible.length" class="px-2 py-1.5 text-sm text-muted-foreground">{{ t('common.noResults') }}</p>
    <Button v-if="truncated && matching.length > visible.length" variant="link" size="sm" @click="showAll = true">
      {{ t('list.showAll', { count: matching.filter((o) => o.value !== '').length }) }}
    </Button>
    <div v-if="customOpen" class="flex flex-col gap-2 p-2">
      <DateTimePicker v-model="customFrom" :prefix="t('list.date.from')" :max-date="customTo || undefined" />
      <DateTimePicker v-model="customTo" :prefix="t('list.date.to')" :min-date="customFrom || undefined" />
      <Button size="sm" :disabled="!customFrom && !customTo" @click="applyCustom">{{ t('list.apply') }}</Button>
    </div>
  </DefineOptions>

  <section v-if="props.variant === 'section'" data-slot="toolbar-filter-section">
    <h3 class="mb-1 px-2 text-xs tracking-wide text-muted-foreground uppercase">{{ filter.label }}</h3>
    <ReuseOptions />
  </section>

  <div v-else ref="root" data-slot="toolbar-filter" :class="cn(
      'flex min-w-0 items-center',
      props.variant === 'bar' && 'my-1 mr-1 rounded-sm border border-outline-edge bg-card font-heading font-semibold',
      props.variant === 'bar' && isActive && 'border-primary bg-primary text-primary-foreground',
    )">
    <Popover :open="open" @update:open="onOpenChange">
      <PopoverTrigger as-child>
        <Button
          v-if="props.variant === 'sort'"
          variant="outline"
          size="sm"
          data-filter-trigger
          :aria-label="`${filter.label}: ${valueLabel}`"
          @keydown.down.prevent="onOpenChange(true)"
        >
          <ArrowUpDown class="size-4" aria-hidden="true" />
          {{ valueLabel }}
        </Button>
        <button
          v-else
          type="button"
          data-filter-trigger
          :class="cn(
            'flex h-full min-w-0 items-center gap-1.5 px-3 text-sm outline-hidden hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
            isActive && 'pr-1.5',
          )"
          @keydown.down.prevent="onOpenChange(true)"
        >
          <span :class="cn('whitespace-nowrap', !isActive && 'text-muted-foreground')">
            {{ showsDefault ? `${filter.label}:` : filter.label }}
          </span>
          <span v-if="isActive" class="max-w-36 truncate">{{ valueLabel }}</span>
          <span v-else-if="showsDefault" class="max-w-36 truncate">{{ valueLabel }}</span>
          <ChevronDown v-if="!isActive" class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        :align="props.variant === 'sort' ? 'end' : 'start'"
        class="max-h-[min(22.5rem,var(--reka-popover-content-available-height))] w-auto max-w-80 min-w-60 overflow-y-auto"
        @open-auto-focus="onOpenAutoFocus"
      >
        <div ref="panel">
          <ReuseOptions />
          <div v-if="props.variant === 'bar' && isActive" class="mt-1 border-t border-border pt-1">
            <Button variant="link" size="sm" @click="clear">{{ t('list.clear') }}</Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
    <IconButton
      v-if="props.variant === 'bar' && isActive"
      size="icon-xs"
      class="mr-1.5 shrink-0"
      :label="t('list.clearFilter', { label: filter.label })"
      @click="clearFromBar"
    >
      <X />
    </IconButton>
  </div>
</template>
