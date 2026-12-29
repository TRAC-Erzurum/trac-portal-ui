import { shallowRef } from 'vue'
import { useVisiblePolling } from '@/composables/useVisiblePolling'
import { api, type ApiError } from '@/lib/api'
import type { AprsStation, AprsStations } from '@/types/aprs'

const POLL_MS = 30_000

/** The caller's most recently heard station, asked once; used to place the map while it opens. */
export async function fetchLatestOwnStation(): Promise<AprsStation | null> {
  try {
    const { stations, ownOlder } = await api.get<AprsStations>('/aprs/stations')
    const own = [...stations, ...ownOlder].filter((station) => station.own)
    own.sort((a, b) => Date.parse(b.lastHeardAt) - Date.parse(a.lastHeardAt))
    return own[0] ?? null
  } catch {
    return null
  }
}

/**
 * Stations of the map layer (`GET /aprs/stations`), fetched at once and every 30 s while the tab is
 * visible. Use it only in a component that exists while the APRS layer is on.
 */
export function useAprsStations() {
  const stations = shallowRef<AprsStation[]>([])
  const ownOlder = shallowRef<AprsStation[]>([])
  let request = 0

  async function refresh() {
    const token = ++request
    try {
      const result = await api.get<AprsStations>('/aprs/stations')
      if (token !== request) return
      stations.value = result.stations
      ownOlder.value = result.ownOlder
    } catch (error) {
      // A failed poll keeps what is on the map, unless the caller may no longer see it.
      const status = (error as Partial<ApiError> | null)?.statusCode
      if (token !== request || (status !== 401 && status !== 403)) return
      stations.value = []
      ownOlder.value = []
    }
  }

  void refresh()
  useVisiblePolling(refresh, POLL_MS)

  return { stations, ownOlder, refresh }
}
