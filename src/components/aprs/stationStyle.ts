import L from 'leaflet'
import { aprsSymbolLayers, SYMBOL_BACKGROUND_SIZE } from '@/components/aprs/symbolSheet'
import type { AprsStation } from '@/types/aprs'

export type AprsDeviceClass = 'app' | 'ht' | 'rig' | 'tracker' | 'other'

export const APRS_DEVICE_CLASSES: AprsDeviceClass[] = ['app', 'ht', 'rig', 'tracker', 'other']

/** Hue is the device class, lightness the age band: up to 10, 30 and 60 minutes. */
export const APRS_CLASS_COLORS: Record<AprsDeviceClass, [string, string, string]> = {
  app: ['#0072b2', '#4c9cc9', '#a6cee4'],
  ht: ['#d55e00', '#e28e4c', '#f0c7a6'],
  rig: ['#8e3a80', '#b075a6', '#d7bad3'],
  tracker: ['#00875f', '#4cab8f', '#a6d5c7'],
  other: ['#7a5230', '#a2866e', '#d0c2b7'],
}

/** Every class after 60 minutes. */
export const APRS_STALE_COLOR = '#8c8c8c'

export function aprsDeviceClass(station: AprsStation): AprsDeviceClass {
  const value = station.device?.class
  return APRS_DEVICE_CLASSES.find((entry) => entry === value) ?? 'other'
}

export function minutesSince(time: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - Date.parse(time)) / 60_000))
}

const escapeHtml = (value: string) => value
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const PIN_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>'

/** The symbol; with `tint` its base cell is painted in that colour and an overlay character stays. */
function glyphHtml(station: AprsStation, tint: string | null): string {
  const layers = aprsSymbolLayers(station.symbol)
  if (!layers) return `<span class="aprs-glyph" style="color:${tint ?? '#fff'}">${PIN_SVG}</span>`

  const image = (items: typeof layers) =>
    `background-image:${items.map(({ sheet }) => `url('${sheet}')`).join(',')};background-position:${items.map(({ position }) => position).join(',')};background-size:${SYMBOL_BACKGROUND_SIZE}`

  if (!tint) return `<span class="aprs-glyph" style="${image(layers)}"></span>`

  const base = layers[layers.length - 1]!
  const mask = `url('${base.sheet}') ${base.position} / ${SYMBOL_BACKGROUND_SIZE} no-repeat`
  const overlay = layers.slice(0, -1)
  return `<span class="aprs-glyph" style="background-color:${tint};-webkit-mask:${mask};mask:${mask}"></span>${
    overlay.length ? `<span class="aprs-glyph" style="${image(overlay)}"></span>` : ''
  }`
}

export function createStationIcon(station: AprsStation): L.DivIcon {
  const minutes = minutesSince(station.lastHeardAt)
  const [fresh, recent, old] = APRS_CLASS_COLORS[aprsDeviceClass(station)]
  const faded = minutes > 30 && minutes <= 60
  const fill = minutes > 60 ? APRS_STALE_COLOR : minutes > 30 ? old : minutes > 10 ? recent : fresh
  const style = `background-color:${fill};border-color:${faded ? fresh : '#fff'};opacity:${faded ? 0.7 : 1}`

  return L.divIcon({
    className: 'aprs-marker',
    html: `<span class="aprs-dot" style="${style}">${glyphHtml(station, faded ? fresh : null)}</span><span class="aprs-label">${escapeHtml(station.callSign)}</span>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  })
}
