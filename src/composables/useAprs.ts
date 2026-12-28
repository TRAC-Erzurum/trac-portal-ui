import { computed, ref, shallowRef } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/lib/api'
import type { AprsDevice, AprsMe, AprsSettings } from '@/types/aprs'

const data = shallowRef<AprsMe | null>(null)
const dataUserId = ref<string | null>(null)
let request = 0

/**
 * The caller's own APRS data (`GET /aprs/me`), shared by the account tab and the equipment views.
 * `me` stays `null` for users who cannot use APRS (below volunteer, or no verified call sign).
 */
export function useAprs() {
  const authStore = useAuthStore()

  const me = computed(() => (dataUserId.value === authStore.user?.id ? data.value : null))

  async function refresh() {
    const userId = authStore.user?.id
    if (!userId || !authStore.hasOperator || !authStore.hasRole('volunteer')) return
    const token = ++request
    let result: AprsMe | null
    try {
      result = await api.get<AprsMe>('/aprs/me')
    } catch {
      result = null
    }
    if (token !== request) return
    data.value = result
    dataUserId.value = userId
  }

  function pairedDevice(equipmentId: string): AprsDevice | null {
    return me.value?.devices.find((device) => device.equipment?.id === equipmentId) ?? null
  }

  /** Grid square of the most recently heard device that has one. */
  const lastHeardSquare = computed(() => {
    const heard = (me.value?.devices ?? []).filter((device) => device.lastGridSquare && device.lastHeardAt)
    heard.sort((a, b) => Date.parse(b.lastHeardAt!) - Date.parse(a.lastHeardAt!))
    return heard[0]?.lastGridSquare ?? null
  })

  return { me, refresh, pairedDevice, lastHeardSquare }
}

const settings = shallowRef<AprsSettings | null>(null)

/** APRS login settings; super admin only. */
export function useAprsSettings() {
  const authStore = useAuthStore()

  const missing = computed(() => authStore.isSuperAdmin && settings.value?.configured === false)

  async function refresh() {
    if (!authStore.isSuperAdmin) return
    try {
      settings.value = await api.get<AprsSettings>('/aprs/settings')
    } catch {
      settings.value = null
    }
  }

  return { settings, missing, refresh }
}
