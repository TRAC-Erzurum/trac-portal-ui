/** Moving and resizing boxes with snapping (D223). Pure; every value is in % of the image. */
import type { Box, ResizeHandle } from './editor-types'

const MIN_WIDTH = 3
const MIN_HEIGHT = 2

export interface SnapLines {
  x: number[]
  y: number[]
}

/** Page edges and center lines, plus left/center/right and top/middle/bottom of the other boxes. */
export function snapLines(others: Box[]): SnapLines {
  return {
    x: [0, 50, 100, ...others.flatMap((b) => [b.x, b.x + b.boxWidth / 2, b.x + b.boxWidth])],
    y: [0, 50, 100, ...others.flatMap((b) => [b.y, b.y + b.boxHeight / 2, b.y + b.boxHeight])],
  }
}

export const round2 = (value: number) => Math.round(value * 100) / 100
export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** A point of the box that can snap; `gain` is how far it travels per unit of the dragged value. */
interface Point {
  at: number
  gain: number
}

function correction(points: Point[], lines: number[], threshold: number): number {
  let best = 0
  let bestDistance = Infinity
  for (const point of points) {
    for (const line of lines) {
      const distance = Math.abs(line - point.at)
      if (distance <= threshold && distance < bestDistance) {
        bestDistance = distance
        best = (line - point.at) / point.gain
      }
    }
  }
  return best
}

interface Snap {
  lines: number[]
  threshold: number
}

/** One axis of a drag. `mode`: which part moves (the whole box, its start edge or its end edge). */
function dragAxis(
  start: number,
  size: number,
  delta: number,
  mode: 'move' | 'start' | 'end' | null,
  min: number,
  snap: Snap | null,
): { start: number; size: number; guides: number[] } {
  if (mode === null) return { start, size, guides: [] }

  const end = start + size
  let low: number
  let high: number
  let value: number
  let pointsAt: (value: number) => Point[]

  if (mode === 'move') {
    low = 0
    high = Math.max(0, 100 - size)
    value = start + delta
    pointsAt = (v) => [v, v + size / 2, v + size].map((at) => ({ at, gain: 1 }))
  } else if (mode === 'start') {
    low = 0
    high = end - min
    value = start + delta
    pointsAt = (v) => [{ at: v, gain: 1 }, { at: (v + end) / 2, gain: 0.5 }]
  } else {
    low = start + min
    high = 100
    value = end + delta
    pointsAt = (v) => [{ at: v, gain: 1 }, { at: (start + v) / 2, gain: 0.5 }]
  }

  value = clamp(value, low, Math.max(low, high))
  if (snap) {
    value = clamp(value + correction(pointsAt(value), snap.lines, snap.threshold), low, Math.max(low, high))
  }
  const guides = snap
    ? snap.lines.filter((line) => pointsAt(value).some((point) => Math.abs(point.at - line) < 0.01))
    : []

  if (mode === 'move') return { start: value, size, guides }
  if (mode === 'start') return { start: value, size: end - value, guides }
  return { start, size: value - start, guides }
}

export interface DragResult {
  box: Box
  guides: SnapLines
}

/**
 * The box after dragging `from` by (dx, dy): moved when `handle` is null, resized otherwise.
 * `snap` is null when snapping is off; `threshold` differs per axis because it is a screen distance.
 */
export function dragBox(
  from: Box,
  handle: ResizeHandle | null,
  dx: number,
  dy: number,
  snap: { lines: SnapLines; thresholdX: number; thresholdY: number } | null,
): DragResult {
  const modeX = handle === null ? 'move' : handle.includes('w') ? 'start' : handle.includes('e') ? 'end' : null
  const modeY = handle === null ? 'move' : handle.includes('n') ? 'start' : handle.includes('s') ? 'end' : null
  const x = dragAxis(from.x, from.boxWidth, dx, modeX, MIN_WIDTH,
    snap && { lines: snap.lines.x, threshold: snap.thresholdX })
  const y = dragAxis(from.y, from.boxHeight, dy, modeY, MIN_HEIGHT,
    snap && { lines: snap.lines.y, threshold: snap.thresholdY })
  return {
    box: { x: round2(x.start), y: round2(y.start), boxWidth: round2(x.size), boxHeight: round2(y.size) },
    guides: { x: x.guides, y: y.guides },
  }
}
