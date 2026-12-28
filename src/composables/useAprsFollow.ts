import { onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import { useDocumentVisibility } from '@vueuse/core'
import L, { type Map as LeafletMap } from 'leaflet'
import { APRS_CLASS_COLORS, aprsDeviceClass } from '@/components/aprs/stationStyle'
import { createTrackLayer } from '@/components/aprs/trackLayer'
import { api, type ApiError } from '@/lib/api'
import type { AprsSelection, AprsStation, AprsTrack, AprsTrackPoint, AprsTrackRange } from '@/types/aprs'

const DAY_MS = 86_400_000
const RANGE_MS: Record<AprsTrackRange, number> = {
  '24h': DAY_MS,
  '7d': 7 * DAY_MS,
  '30d': 30 * DAY_MS,
  '90d': 90 * DAY_MS,
}
export const APRS_TRACK_RANGES = Object.keys(RANGE_MS) as AprsTrackRange[]

interface TrackEntry {
  points: AprsTrackPoint[]
  /** Position of the station when the track was last asked for. */
  positionAt: string
  failed: boolean
  again: boolean
  busy: Promise<void> | null
}

export function matchesSelection(selection: AprsSelection, station: AprsStation): boolean {
  return selection.type === 'station'
    ? station.callSign === selection.callSign
    : station.baseCallSign === selection.baseCallSign
}

/**
 * Following one station or call sign: the followed stations (kept after they leave the map's 24
 * hours), their tracks and the map view. Ends with the component that uses it.
 */
export function useAprsFollow(
  map: LeafletMap,
  stations: Readonly<Ref<AprsStation[]>>,
  ownOlder: Readonly<Ref<AprsStation[]>>,
  maxZoom: number,
) {
  const following = shallowRef<AprsSelection | null>(null)
  const followed = shallowRef<AprsStation[]>([])
  const range = ref<AprsTrackRange>('24h')

  const entries = new Map<string, TrackEntry>()
  const layer = createTrackLayer(map)
  /** Set once the first tracks of a follow or a range are in view. */
  let framed = false
  let load = 0

  function draw() {
    const tracks = followed.value.map((station) => ({
      points: entries.get(station.callSign)?.points ?? [],
      color: APRS_CLASS_COLORS[aprsDeviceClass(station)][0],
    }))
    layer.draw(tracks, RANGE_MS[range.value])
  }

  const positions = () => followed.value.map((station) => L.latLng(station.latitude, station.longitude))
  const positionKey = () => followed.value.map((s) => `${s.callSign}:${s.latitude},${s.longitude}`).sort().join()

  function fit(points: L.LatLng[]) {
    if (points.length) map.fitBounds(L.latLngBounds(points), { padding: [60, 60], maxZoom })
  }

  /** The station may no longer be seen. */
  function drop(callSign: string) {
    entries.delete(callSign)
    followed.value = followed.value.filter((station) => station.callSign !== callSign)
    if (followed.value.length) draw()
    else stop()
  }

  async function request(callSign: string, entry: TrackEntry) {
    do {
      entry.again = false
      const query = new URLSearchParams({ range: range.value })
      const since = entry.points.at(-1)?.at
      if (since) query.set('since', since)
      try {
        const track = await api.get<AprsTrack>(`/aprs/stations/${encodeURIComponent(callSign)}/track?${query}`)
        if (entries.get(callSign) !== entry) return
        entry.failed = false
        if (!track.points.length) continue
        const cutoff = Date.now() - RANGE_MS[range.value]
        entry.points = [...entry.points, ...track.points].filter((point) => Date.parse(point.at) >= cutoff)
        draw()
      } catch (error) {
        if (entries.get(callSign) !== entry) return
        const status = (error as Partial<ApiError> | null)?.statusCode
        if (status === 403 || status === 404) drop(callSign)
        else entry.failed = true
        return
      }
    } while (entry.again)
  }

  /** Fetches the whole track the first time, then only what is new. */
  function update(station: AprsStation): Promise<void> {
    const { callSign, positionAt } = station
    const entry = entries.get(callSign) ?? { points: [], positionAt, failed: false, again: false, busy: null }
    entries.set(callSign, entry)
    entry.positionAt = positionAt
    if (entry.busy) {
      entry.again = true
      return entry.busy
    }
    entry.busy = request(callSign, entry).finally(() => { entry.busy = null })
    return entry.busy
  }

  /** New tracks for the current follow and range, then fits them. */
  async function loadTracks() {
    const token = ++load
    framed = false
    entries.clear()
    draw()
    await Promise.all(followed.value.map(update))
    if (token !== load || !following.value) return
    framed = true
    const points = [...entries.values()].flatMap((entry) => entry.points)
    fit([...points.map((point) => L.latLng(point.latitude, point.longitude)), ...positions()])
  }

  function listed(selection: AprsSelection) {
    return [...ownOlder.value, ...stations.value].filter((station) => matchesSelection(selection, station))
  }

  function follow(selection: AprsSelection) {
    const found = listed(selection)
    if (!found.length) return
    following.value = selection
    followed.value = found
    // Others have the last 24 hours only; own tracks start at the shortest range with something in it.
    const age = Date.now() - Math.max(...found.map((station) => Date.parse(station.lastHeardAt)))
    range.value = found.every((station) => station.own)
      ? APRS_TRACK_RANGES.find((entry) => age <= RANGE_MS[entry]) ?? '90d'
      : '24h'
    void loadTracks()
  }

  function setRange(next: AprsTrackRange) {
    if (next === range.value) return
    range.value = next
    void loadTracks()
  }

  function stop() {
    load++
    following.value = null
    followed.value = []
    entries.clear()
    draw()
  }

  watch([stations, ownOlder], () => {
    const selection = following.value
    if (!selection) return
    const before = positionKey()
    const kept = new Map(followed.value.map((station) => [station.callSign, station]))
    for (const station of listed(selection)) kept.set(station.callSign, station)
    followed.value = [...kept.values()]

    for (const station of followed.value) {
      const entry = entries.get(station.callSign)
      if (!entry || entry.failed || entry.positionAt !== station.positionAt) void update(station)
    }

    if (!framed || positionKey() === before) return
    if (selection.type === 'station') map.panTo(positions()[0]!)
    else fit(positions())
  })

  watch(useDocumentVisibility(), (state) => {
    if (state === 'visible') followed.value.forEach((station) => void update(station))
  })

  map.on('moveend', draw)
  onScopeDispose(() => {
    load++
    entries.clear()
    map.off('moveend', draw)
    layer.remove()
  })

  return { following, followed, range, follow, setRange, stop }
}
