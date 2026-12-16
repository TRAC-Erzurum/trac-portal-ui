export interface LocationValue {
  /** Canonical name from /qth/countries, '' when unset. */
  country: string
  /** Province. */
  city: string
  district: string
  lat: number | null
  lng: number | null
  /** Read-only: legacy or redacted records that have only a grid square. */
  gridSquare?: string | null
}

export const DEFAULT_COUNTRY = 'Türkiye'

export function emptyLocation(): LocationValue {
  return { country: DEFAULT_COUNTRY, city: '', district: '', lat: null, lng: null }
}

export function isSameLocation(a: LocationValue, b: LocationValue): boolean {
  return (
    a.country === b.country &&
    a.city === b.city &&
    a.district === b.district &&
    a.lat === b.lat &&
    a.lng === b.lng &&
    (a.gridSquare || null) === (b.gridSquare || null)
  )
}

/**
 * Request fields for a location. The default country alone is not a location,
 * so an untouched or cleared value is sent as all null.
 */
export function toLocationPayload(value: LocationValue) {
  const city = value.city.trim()
  const district = value.district.trim()
  const hasPoint = value.lat != null && value.lng != null
  const hasContent = hasPoint || !!city || !!district || value.country !== DEFAULT_COUNTRY
  return {
    country: hasContent ? value.country || null : null,
    city: city || null,
    district: district || null,
    latitude: hasPoint ? value.lat : null,
    longitude: hasPoint ? value.lng : null,
  }
}
