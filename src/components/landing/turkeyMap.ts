/**
 * Geometry of the Türkiye SVG maps on the landing page (root issue #189, D128, D129).
 */
export const MAP_WIDTH = 905
export const MAP_HEIGHT = 390
export const ERZURUM = { lat: 39.906, lon: 41.272 }

const PROVINCES_URL = '/geojson/gadm41_TUR_1.json'
const WEST = 25.6
const NORTH = 42.2
const UNITS_PER_DEGREE = 60
/** Longitude is shortened by the cosine of the middle latitude (39°). */
const LON_SCALE = 0.7771459614569709
const EARTH_RADIUS_KM = 6371
const BOX_PADDING = 0.2
const BOX_MIN_DEGREES = 1.5

export interface Province {
  name: string
  d: string
}

interface GeoPoint {
  lat: number
  lon: number
}

/** A polygon is a list of rings, a ring a list of [lon, lat] pairs. */
type Polygon = number[][][]

interface ProvinceCollection {
  features: {
    properties: { NAME_1?: string }
    geometry: { type: 'Polygon'; coordinates: Polygon } | { type: 'MultiPolygon'; coordinates: Polygon[] }
  }[]
}

export function project(lon: number, lat: number): { x: number; y: number } {
  return { x: (lon - WEST) * UNITS_PER_DEGREE * LON_SCALE, y: (NORTH - lat) * UNITS_PER_DEGREE }
}

export function unproject(x: number, y: number): { lon: number; lat: number } {
  return { lon: x / (UNITS_PER_DEGREE * LON_SCALE) + WEST, lat: NORTH - y / UNITS_PER_DEGREE }
}

const round1 = (value: number) => Math.round(value * 10) / 10

function ringPath(ring: number[][]): string {
  const points = ring.map(([lon, lat]) => {
    const { x, y } = project(lon!, lat!)
    return `${round1(x)} ${round1(y)}`
  })
  return `M${points.join('L')}Z`
}

let provinces: Promise<Province[]> | null = null

async function fetchProvinces(): Promise<Province[]> {
  const response = await fetch(PROVINCES_URL)
  if (!response.ok) throw new Error('adm1-geo-unavailable')
  const collection = (await response.json()) as ProvinceCollection
  return collection.features.map(({ properties, geometry }) => {
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
    return { name: properties.NAME_1 ?? '', d: polygons.flatMap((polygon) => polygon.map(ringPath)).join('') }
  })
}

export function loadProvinces(): Promise<Province[]> {
  // A failed request is not kept, so the next caller tries again.
  provinces ??= fetchProvinces().catch((error: unknown) => {
    provinces = null
    throw error
  })
  return provinces
}

export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const rad = (deg: number) => (deg * Math.PI) / 180
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Centre and padded length (degrees) of one direction of the station bounding box. */
function boxSide(values: number[]): { centre: number; span: number } {
  const min = Math.min(...values)
  const max = Math.max(...values)
  return { centre: (min + max) / 2, span: Math.max((max - min) * (1 + 2 * BOX_PADDING), BOX_MIN_DEGREES) }
}

/** viewBox around the given points, in the aspect ratio of the full map and never larger than it. */
export function stationViewBox(points: GeoPoint[]): { x: number; y: number; w: number; h: number } {
  const full = { x: 0, y: 0, w: MAP_WIDTH, h: MAP_HEIGHT }
  if (!points.length) return full

  const lon = boxSide(points.map((point) => point.lon))
  const lat = boxSide(points.map((point) => point.lat))
  const centre = project(lon.centre, lat.centre)
  const aspect = MAP_WIDTH / MAP_HEIGHT
  const width = lon.span * UNITS_PER_DEGREE * LON_SCALE
  const height = lat.span * UNITS_PER_DEGREE
  const w = Math.max(width, height * aspect)
  if (w >= MAP_WIDTH) return full
  const h = w / aspect

  return { x: centre.x - w / 2, y: centre.y - h / 2, w, h }
}
