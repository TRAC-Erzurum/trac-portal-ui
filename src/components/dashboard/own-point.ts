import { parseLocatorForMap, type LatLng } from '@/lib/maidenhead'
import type { Operator } from '@/stores/auth'

/** Operator coordinates, else the centre of the operator's grid square (#191 "Own point"). */
export function ownPoint(operator: Operator | undefined): LatLng | null {
  if (!operator) return null
  if (operator.latitude != null && operator.longitude != null) {
    return [Number(operator.latitude), Number(operator.longitude)]
  }
  const parsed = operator.gridSquare ? parseLocatorForMap(operator.gridSquare) : null
  return parsed ? [parsed.wgs84.lat, parsed.wgs84.lng] : null
}
