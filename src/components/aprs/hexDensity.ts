import type { LatLngTuple, Map as LeafletMap } from 'leaflet'
import type { AprsStation } from '@/types/aprs'

/** Cell radius in screen pixels. */
const RADIUS = 36
const SQRT3 = Math.sqrt(3)

export interface HexCell {
  corners: LatLngTuple[]
  stations: AprsStation[]
}

/**
 * Groups stations into pointy-top hexagons. The grid is fixed in the projected pixels of the current
 * zoom, so cells do not move while panning.
 */
export function hexCells(map: LeafletMap, stations: AprsStation[]): HexCell[] {
  const zoom = map.getZoom()
  const cells = new Map<string, { q: number; r: number; stations: AprsStation[] }>()

  for (const station of stations) {
    const point = map.project([station.latitude, station.longitude], zoom)
    const fq = ((SQRT3 / 3) * point.x - point.y / 3) / RADIUS
    const fr = ((2 / 3) * point.y) / RADIUS
    // Cube rounding to the nearest hexagon.
    let q = Math.round(fq)
    let r = Math.round(fr)
    const s = Math.round(-fq - fr)
    const dq = Math.abs(q - fq)
    const dr = Math.abs(r - fr)
    const ds = Math.abs(s + fq + fr)
    if (dq > dr && dq > ds) q = -r - s
    else if (dr > ds) r = -q - s

    const key = `${q},${r}`
    const existing = cells.get(key)
    if (existing) existing.stations.push(station)
    else cells.set(key, { q, r, stations: [station] })
  }

  return [...cells.values()].map((entry) => {
    const x = RADIUS * SQRT3 * (entry.q + entry.r / 2)
    const y = RADIUS * 1.5 * entry.r
    const corners = Array.from({ length: 6 }, (_, i): LatLngTuple => {
      const angle = (Math.PI / 180) * (60 * i - 30)
      const corner = map.unproject([x + RADIUS * Math.cos(angle), y + RADIUS * Math.sin(angle)], zoom)
      return [corner.lat, corner.lng]
    })
    return { corners, stations: entry.stations }
  })
}

/** Colour by the cell's share of all stations in the view. */
export function densityColor(share: number): string {
  if (share <= 0.1) return '#f2d58a'
  if (share <= 0.25) return '#e3a23c'
  if (share <= 0.5) return '#c4622d'
  return '#8f2a21'
}
