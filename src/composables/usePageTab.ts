import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useRoute, useRouter } from 'vue-router'

export interface PageTab {
  value: string
  label: string
  /** Total of the tab's record list; leave undefined until the first response. */
  count?: number | null
  countTone?: 'default' | 'warning'
  /** `false` hides the tab (missing permission). Defaults to visible. */
  visible?: boolean
}

/**
 * Selected page tab, kept in the `tab` query key (the default tab is not written).
 * Reading has no side effects, so pages may call this next to `<PageTabs>`.
 */
export function usePageTab(
  tabs: MaybeRefOrGetter<PageTab[]>,
  defaultValue: MaybeRefOrGetter<string>,
) {
  const route = useRoute()
  const router = useRouter()

  const visibleTabs = computed(() => toValue(tabs).filter((tab) => tab.visible !== false))

  const fallback = computed(() => {
    const value = toValue(defaultValue)
    return visibleTabs.value.some((tab) => tab.value === value) ? value : (visibleTabs.value[0]?.value ?? value)
  })

  const current = computed(() => {
    const value = route.query.tab
    return visibleTabs.value.find((tab) => tab.value === value)?.value ?? fallback.value
  })

  /** Pushes a history entry, so the back button returns to the previous tab. */
  function select(value: string) {
    if (value === current.value) return
    const query = { ...route.query }
    if (value === toValue(defaultValue)) delete query.tab
    else query.tab = value
    void router.push({ query, hash: route.hash })
  }

  return { current, visibleTabs, select }
}
