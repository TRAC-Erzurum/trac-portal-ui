import { withCartoApiKey } from '@/lib/carto'

export type MapBaseLayer = 'standard' | 'satellite' | 'terrain'

export const MAP_BASE_LAYERS: MapBaseLayer[] = ['standard', 'satellite', 'terrain']

/** Tile URL template of a base map. */
export function baseTileUrl(layer: MapBaseLayer, dark: boolean): string {
  if (layer === 'satellite') {
    return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
  }
  if (layer === 'terrain') return 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png'
  return dark
    ? withCartoApiKey('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png')
    : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
}

/** One tile over Turkey, used as the picture of a base map. */
export function baseThumbnailUrl(layer: MapBaseLayer, dark: boolean): string {
  return baseTileUrl(layer, dark)
    .replace('{s}', 'a')
    .replace('{z}', '6')
    .replace('{x}', '37')
    .replace('{y}', '24')
    .replace('{r}', '')
}
