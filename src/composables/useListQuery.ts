import { computed, onScopeDispose, reactive, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQuery, type Router } from 'vue-router'

export interface ListQueryOptions<K extends string> {
  /**
   * Accepted values per key, as a list or a check. A value from the URL that is not accepted is
   * dropped and the default applies. Keys without an entry accept any text (search, ids, cities).
   */
  allowed?: Partial<Record<K, readonly string[] | ((value: string) => boolean)>>
  /** Tab name of a detail page: the URL keys become `members.search`, `members.role`, ... */
  prefix?: string
  /** Keys applied after `debounce` ms. Default `['search']`. Clearing applies at once. */
  debounceKeys?: readonly K[]
  debounce?: number
}

/** `allowed` check for the `from`/`to` keys of a date filter. */
export function isCalendarDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

/** Query not yet committed by the router, so two lists on one page do not overwrite each other. */
const pendingQueries = new WeakMap<Router, LocationQuery>()

/**
 * Search, filters and sort of a list page, kept in the route query (#182, D62).
 * `defaults` names the query parameters (the API names of D67) with their default values;
 * `''` means "all". Values equal to the default are not written to the URL.
 *
 * - `state`: what the controls show; bind it (`v-model:search="state.search"`) or call `set`.
 * - `applied`: every key, with debounced keys settled. Watch `params` or `applied` to fetch.
 * - `params`: only the keys that differ from their default, ready for the API.
 */
export function useListQuery<D extends Record<string, string>>(
  defaults: D,
  options: ListQueryOptions<keyof D & string> = {},
) {
  type Key = keyof D & string

  const route = useRoute()
  const router = useRouter()
  const ownRoute = route.name
  const keys = Object.keys(defaults) as Key[]
  const debounceKeys = new Set<string>(options.debounceKeys ?? ['search'])
  const urlKey = (key: Key) => (options.prefix ? `${options.prefix}.${key}` : key)

  function accept(key: Key, raw: unknown): string {
    const value = Array.isArray(raw) ? raw[0] : raw
    if (typeof value !== 'string' || value === '') return defaults[key]!
    const rule = options.allowed?.[key]
    if (!rule) return value
    const ok = typeof rule === 'function' ? rule(value) : rule.includes(value)
    return ok ? value : defaults[key]!
  }

  function read(): Record<Key, string> {
    return Object.fromEntries(keys.map((key) => [key, accept(key, route.query[urlKey(key)])])) as Record<Key, string>
  }

  const initial = read()
  const state = reactive({ ...initial }) as Record<Key, string>
  const applied = ref({ ...initial }) as { value: Record<Key, string> }
  let timer: ReturnType<typeof setTimeout> | undefined

  function writeUrl() {
    if (route.name !== ownRoute) return
    const current = pendingQueries.get(router) ?? router.currentRoute.value.query
    const next: LocationQuery = { ...current }
    for (const key of keys) {
      const value = applied.value[key]
      if (value === defaults[key]) delete next[urlKey(key)]
      else next[urlKey(key)] = value
    }
    if (JSON.stringify(next) === JSON.stringify(current)) return
    pendingQueries.set(router, next)
    void router
      .replace({ query: next, hash: router.currentRoute.value.hash })
      .finally(() => {
        if (pendingQueries.get(router) === next) pendingQueries.delete(router)
      })
  }

  function apply() {
    clearTimeout(timer)
    timer = undefined
    if (keys.every((key) => applied.value[key] === state[key])) return
    applied.value = { ...state }
    writeUrl()
  }

  watch(
    () => keys.map((key) => state[key]),
    (values, previous) => {
      const changed = keys.filter((_, index) => values[index] !== previous[index])
      const wait = changed.length > 0 && changed.every((key) => debounceKeys.has(key) && state[key] !== '')
      clearTimeout(timer)
      if (wait) timer = setTimeout(apply, options.debounce ?? 300)
      else apply()
    },
  )

  // Back/forward and links within the same page change the query under us.
  watch(
    () => keys.map((key) => route.query[urlKey(key)]),
    () => {
      if (route.name !== ownRoute) return
      const next = read()
      if (keys.every((key) => next[key] === applied.value[key])) return
      clearTimeout(timer)
      applied.value = { ...next }
      Object.assign(state, next)
    },
  )

  onScopeDispose(() => clearTimeout(timer))

  // Drop unknown values and written-out defaults from the opened URL.
  const isClean = keys.every((key) => {
    const raw = route.query[urlKey(key)]
    return raw === undefined || (raw === initial[key] && raw !== defaults[key])
  })
  if (!isClean) writeUrl()

  const params = computed(
    () =>
      Object.fromEntries(
        keys.filter((key) => applied.value[key] !== defaults[key]).map((key) => [key, applied.value[key]]),
      ) as Partial<Record<Key, string>>,
  )

  /** Sets several keys at once; unknown keys are ignored, `''` means the key's default. Fits `ListToolbar`'s `@change`. */
  function set(changes: Record<string, string>) {
    for (const [key, value] of Object.entries(changes)) {
      if (Object.hasOwn(defaults, key)) state[key as Key] = value || defaults[key as Key]!
    }
  }

  /** Puts keys back to their defaults; without arguments every key except `search` and `sort`. */
  function reset(...only: Key[]) {
    for (const key of only.length ? only : keys.filter((k) => k !== 'search' && k !== 'sort')) {
      state[key] = defaults[key]!
    }
  }

  return { state, applied: computed(() => applied.value), params, set, reset }
}
