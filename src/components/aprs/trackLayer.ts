import L, { type Map as LeafletMap } from 'leaflet'
import type { AprsTrackPoint } from '@/types/aprs'

/** Older parts are fainter: one opacity for each fifth of the range, oldest first. */
const OPACITIES = [0.36, 0.52, 0.68, 0.84, 1]
/** Screen distance between two direction chevrons. */
const CHEVRON_GAP = 80
const CHEVRON_SIZE = 5
/** Above the tiles and below every other overlay. */
const PANE = 'aprsTracks'

export interface AprsTrackLine {
  points: AprsTrackPoint[]
  color: string
}

/**
 * Tracks on a canvas of their own, so that thousands of points stay usable. Nothing in it takes
 * pointer events. Draw again after the map moved: chevrons depend on the zoom and the view.
 */
export function createTrackLayer(map: LeafletMap) {
  const pane = map.getPane(PANE) ?? map.createPane(PANE)
  pane.style.zIndex = '390'
  pane.style.pointerEvents = 'none'

  const renderer = L.canvas({ pane: PANE, padding: 0.5 })
  const group = L.layerGroup().addTo(map)

  function drawTrack({ points, color }: AprsTrackLine, start: number, sliceMs: number) {
    const lines: L.LatLng[][][] = OPACITIES.map(() => [])
    const chevrons: L.LatLng[][][] = OPACITIES.map(() => [])
    const zoom = map.getZoom()
    const view = map.getBounds().pad(0.5)
    /** Distance along the track to the next chevron. */
    let ahead = CHEVRON_GAP / 2
    let openSlice = -1

    for (let index = 1; index < points.length; index++) {
      const previous = points[index - 1]!
      const point = points[index]!
      if (point.gapBefore) {
        openSlice = -1
        continue
      }
      const slice = Math.min(OPACITIES.length - 1, Math.max(0, Math.floor((Date.parse(point.at) - start) / sliceMs)))
      const from = L.latLng(previous.latitude, previous.longitude)
      const to = L.latLng(point.latitude, point.longitude)
      if (slice === openSlice) lines[slice]!.at(-1)!.push(to)
      else lines[slice]!.push([from, to])
      openSlice = slice

      const origin = map.project(from, zoom)
      const step = map.project(to, zoom).subtract(origin)
      const length = Math.hypot(step.x, step.y)
      if (!length) continue
      const along = step.divideBy(length)
      const across = L.point(-along.y, along.x).multiplyBy(CHEVRON_SIZE)
      for (; ahead <= length; ahead += CHEVRON_GAP) {
        const tip = origin.add(along.multiplyBy(ahead))
        const tipLatLng = map.unproject(tip, zoom)
        if (!view.contains(tipLatLng)) continue
        const back = tip.subtract(along.multiplyBy(CHEVRON_SIZE))
        chevrons[slice]!.push([map.unproject(back.add(across), zoom), tipLatLng, map.unproject(back.subtract(across), zoom)])
      }
      ahead -= length
    }

    OPACITIES.forEach((opacity, slice) => {
      const style: L.PolylineOptions = { renderer, color, opacity, interactive: false }
      if (lines[slice]!.length) L.polyline(lines[slice]!, { ...style, weight: 3 }).addTo(group)
      if (chevrons[slice]!.length) L.polyline(chevrons[slice]!, { ...style, weight: 2 }).addTo(group)
    })
  }

  return {
    draw(tracks: AprsTrackLine[], rangeMs: number) {
      group.clearLayers()
      const start = Date.now() - rangeMs
      for (const track of tracks) drawTrack(track, start, rangeMs / OPACITIES.length)
    },
    remove() {
      group.remove()
      renderer.remove()
    },
  }
}
