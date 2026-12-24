import { computed, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useDocumentVisibility, useIntervalFn } from '@vueuse/core'

/**
 * Calls `refresh` every `intervalMs` (`null`: no polling) while the tab is visible, and once when
 * it becomes visible again (#191, D168).
 */
export function useVisiblePolling(refresh: () => unknown, intervalMs: MaybeRefOrGetter<number | null>) {
  const visibility = useDocumentVisibility()
  const delay = computed(() => toValue(intervalMs) ?? 0)
  const { pause, resume } = useIntervalFn(() => void refresh(), delay, { immediate: false })

  watch(
    [delay, visibility],
    ([ms, state]) => {
      pause()
      if (ms > 0 && state === 'visible') resume()
    },
    { immediate: true },
  )

  watch(visibility, (state) => {
    if (state === 'visible') void refresh()
  })
}
