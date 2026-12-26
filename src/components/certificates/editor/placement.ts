/** Where a new element goes (D223). Pure; every value is in % of the image. */
import type { Box } from './editor-types'

export const NEW_ELEMENT_BOX = { x: 20, boxWidth: 60, boxHeight: 12 } as const

const START_Y = 50
const GAP = 2

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.boxWidth && b.x < a.x + a.boxWidth && a.y < b.y + b.boxHeight && b.y < a.y + a.boxHeight

/** The first free spot going down from the middle, then up; the middle when none is free. */
export function placeNewElement(others: Box[]): Box {
  const box: Box = { ...NEW_ELEMENT_BOX, y: START_Y }
  const step = box.boxHeight + GAP
  const candidates: number[] = []
  for (let y = START_Y; y + box.boxHeight <= 100; y += step) candidates.push(y)
  for (let y = START_Y - step; y >= 0; y -= step) candidates.push(y)
  const free = candidates.find((y) => !others.some((other) => overlaps({ ...box, y }, other)))
  return { ...box, y: free ?? START_Y }
}
