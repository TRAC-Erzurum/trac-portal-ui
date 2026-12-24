import { computed, ref, shallowRef } from 'vue'
import { useVisiblePolling } from '@/composables/useVisiblePolling'
import { api } from '@/lib/api'
import type { DashboardOperations } from '@/types/dashboard'

/** `GET /dashboard/operations` with the refresh rules of #191 D168. */
export function useDashboardOperations(enabled: () => boolean) {
  const data = shallowRef<DashboardOperations | null>(null)
  const isLoading = ref(true)
  const loadFailed = ref(false)
  /** Server clock minus client clock, for elapsed and remaining minutes. */
  const clockOffset = ref(0)
  let latest = 0

  /** Silent once there is data: no skeleton, and a failure keeps what is shown. */
  async function refresh() {
    if (!enabled()) return
    const request = ++latest
    loadFailed.value = false
    if (!data.value) isLoading.value = true
    try {
      const response = await api.get<DashboardOperations>('/dashboard/operations')
      if (request !== latest) return
      data.value = response
      clockOffset.value = Date.parse(response.serverTime) - Date.now() || 0
    } catch (error) {
      if (request !== latest) return
      console.error('Failed to fetch dashboard operations:', error)
      loadFailed.value = !data.value
    } finally {
      if (request === latest) isLoading.value = false
    }
  }

  const interval = computed(() => {
    const state = data.value?.featured?.state
    if (state === 'live') return 30_000
    return state === 'today' ? 60_000 : null
  })
  useVisiblePolling(refresh, interval)
  void refresh()

  return { data, isLoading, loadFailed, clockOffset, refresh }
}
