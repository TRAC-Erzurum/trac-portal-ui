import { api } from '@/lib/api'

export interface ResolvedPlace {
  country: string | null
  countryCode: string | null
  city: string | null
  district: string | null
  displayName: string | null
}

export interface PlaceSearchResult {
  lat: number
  lng: number
  displayName: string
  type: string
}

export type ResolvePlaceResult =
  | { status: 'ok'; place: ResolvedPlace }
  | { status: 'unavailable' }

/** Successful answers only, so a retry after a failure asks the server again. */
const placeCache = new Map<string, ResolvedPlace>()

export function usePlaceLookup() {
  async function resolvePlace(lat: number, lng: number): Promise<ResolvePlaceResult> {
    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`
    const cached = placeCache.get(key)
    if (cached) return { status: 'ok', place: cached }
    try {
      const place = await api.get<ResolvedPlace>(
        `/qth/place?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
      )
      placeCache.set(key, place)
      return { status: 'ok', place }
    } catch {
      return { status: 'unavailable' }
    }
  }

  async function searchPlaces(query: string): Promise<PlaceSearchResult[]> {
    const results = await api.get<PlaceSearchResult[]>(
      `/qth/search?q=${encodeURIComponent(query)}&limit=5`,
    )
    return Array.isArray(results) ? results : []
  }

  return { resolvePlace, searchPlaces }
}
