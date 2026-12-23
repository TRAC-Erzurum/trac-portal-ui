/** Facet counts of the list endpoints (#182, D63). */
export interface FacetValue {
  /** The exact value the filter's query parameter accepts */
  value: string
  count: number
  /** Only on id filters (`categoryId`, `statusId`, `branchId`) */
  label?: string
}

/** Keyed by the filter's query parameter name; group-only keys (`month`, `rootCategoryId`) too. */
export type Facets = Record<string, FacetValue[]>

/** `facets` is returned on the first page only: keep the previous one on "load more". */
export interface FacetedList<T> {
  data: T[]
  total: number
  facets?: Facets
}
