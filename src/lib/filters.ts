import type { Ref } from 'vue'
import { istanbulDay } from '@/lib/istanbul-day'
import type { Facets } from '@/types/facets'

/** One filter that differs from its default. `FilterBar` shows it as a removable chip below `lg`. */
export interface ActiveFilter {
  key: string
  /** Chip text: the selected value as the user sees it, e.g. "Aktif" or "Son 1 hafta" */
  label: string
  /** Resets this filter to its default */
  clear: () => void
}

/**
 * `[ActiveFilter]` when `model` differs from `defaultValue`, else `[]`. Spread several into
 * `FilterBar`'s `filters`: `[...filterChip('status', status, 'all', statusLabel), ...]`.
 */
export function filterChip<T>(
  key: string,
  model: Ref<T>,
  defaultValue: T,
  label: (value: T) => string,
): ActiveFilter[] {
  if (model.value === defaultValue) return []
  return [{ key, label: label(model.value), clear: () => { model.value = defaultValue } }]
}

/** One radio row of a `ListToolbar` filter or of the sort popover. */
export interface FilterOption {
  /** Query parameter value; `''` is the "all" row */
  value: string
  label: string
  /** Facet count; omit on the "all" row and on sort options */
  count?: number
}

interface ListFilterBase {
  /** Query parameter name */
  key: string
  /** e.g. "Durum" */
  label: string
  /** Leaves the bar when the toolbar is narrower than 720px ("(c)" in D67) */
  collapses?: boolean
}

export interface OptionsListFilter extends ListFilterBase {
  type?: 'options'
  value: string
  /** Default `''` ("all"). A non-empty default is shown in the bar as "Durum: Aktif". */
  defaultValue?: string
  options: FilterOption[]
}

/** Presets plus a custom range. `from`/`to` are calendar days (`YYYY-MM-DD`) or `''`. */
export interface DateRangeListFilter extends ListFilterBase {
  type: 'date-range'
  from: string
  to: string
  /** Query parameter names, default `from` and `to` */
  fromKey?: string
  toKey?: string
}

export type ListFilter = OptionsListFilter | DateRangeListFilter

export function filterDefault(filter: OptionsListFilter): string {
  return filter.defaultValue ?? ''
}

export function isFilterActive(filter: ListFilter): boolean {
  if (filter.type === 'date-range') return !!(filter.from || filter.to)
  return filter.value !== filterDefault(filter)
}

/** The query changes that put a filter back to its default. */
export function filterReset(filter: ListFilter): Record<string, string> {
  if (filter.type === 'date-range') {
    return { [filter.fromKey ?? 'from']: '', [filter.toKey ?? 'to']: '' }
  }
  return { [filter.key]: filterDefault(filter) }
}

export type DatePreset = 'today' | 'last7Days' | 'thisMonth'

export const DATE_PRESETS: readonly DatePreset[] = ['today', 'last7Days', 'thisMonth']

export function datePresetRange(preset: DatePreset, now: Date = new Date()): { from: string; to: string } {
  const to = istanbulDay(now)
  if (preset === 'today') return { from: to, to }
  if (preset === 'thisMonth') return { from: `${to.slice(0, 8)}01`, to }
  return { from: istanbulDay(now.getTime() - 6 * 86_400_000), to }
}

export function matchingDatePreset(from: string, to: string): DatePreset | undefined {
  return DATE_PRESETS.find((preset) => {
    const range = datePresetRange(preset)
    return range.from === from && range.to === to
  })
}

/** Count of one facet value; 0 when the facet or the value is missing. */
export function facetCount(facets: Facets | undefined, key: string, value: string): number {
  return facets?.[key]?.find((item) => item.value === value)?.count ?? 0
}

/** Adds facet counts to a fixed option list (enum filters). The "all" row (`''`) gets none. */
export function withFacetCounts(
  options: FilterOption[],
  facets: Facets | undefined,
  key: string,
): FilterOption[] {
  if (!facets?.[key]) return options
  return options.map((option) =>
    option.value === '' ? option : { ...option, count: facetCount(facets, key, option.value) },
  )
}

/** Options built from the facet itself (band, city, category...). Add the "all" row yourself. */
export function facetOptions(
  facets: Facets | undefined,
  key: string,
  label: (value: string) => string = (value) => value,
): FilterOption[] {
  return (facets?.[key] ?? []).map((item) => ({
    value: item.value,
    label: item.label ?? label(item.value),
    count: item.count,
  }))
}

/** Groups consecutive items with the same key, keeping the list order (D57). */
export function groupConsecutive<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
): { key: string; items: T[] }[] {
  const groups: { key: string; items: T[] }[] = []
  for (const item of items) {
    const key = keyOf(item)
    const last = groups[groups.length - 1]
    if (last?.key === key) last.items.push(item)
    else groups.push({ key, items: [item] })
  }
  return groups
}
