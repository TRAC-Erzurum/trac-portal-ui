import type { Ref } from 'vue'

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
