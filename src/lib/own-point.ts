import { maidenheadToWGS84, validateGridLocator } from '@/lib/maidenhead'
import type { Operator } from '@/stores/auth'

/** The viewer's own point (#191): stored coordinates, else the centre of the grid square. */
export function ownPointOf(operator: Operator | null | undefined): { lat: number; lng: number } | null {
  if (!operator) return null
  if (operator.latitude != null && operator.longitude != null) {
    return { lat: Number(operator.latitude), lng: Number(operator.longitude) }
  }
  const grid = operator.gridSquare?.trim()
  return grid && validateGridLocator(grid) ? maidenheadToWGS84(grid) : null
}
