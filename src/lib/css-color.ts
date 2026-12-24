/**
 * Resolves the CSS color tokens of `src/style.css` to plain `rgb()`/`rgba()` strings.
 *
 * Tokens are hex (`oklch()` is still accepted). ECharts (zrender) cannot parse `oklch()` or `var()`, and Leaflet writes colors to SVG attributes,
 * so both need concrete values. The conversion is done in code instead of through a canvas because
 * some browsers add noise to canvas reads as fingerprinting protection.
 *
 * In components use the `useTokenColor` composable, which also reacts to theme changes.
 */
export type ColorToken =
  | 'background' | 'foreground'
  | 'card' | 'card-foreground'
  | 'popover' | 'popover-foreground'
  | 'primary' | 'primary-foreground'
  | 'secondary' | 'secondary-foreground'
  | 'muted' | 'muted-foreground'
  | 'accent' | 'accent-foreground'
  | 'destructive' | 'destructive-strong' | 'destructive-solid' | 'destructive-foreground'
  | 'success' | 'success-strong'
  | 'warning' | 'warning-strong'
  | 'info' | 'info-strong'
  | 'severity-high' | 'severity-high-strong'
  | 'border' | 'input' | 'ring'
  | 'key-edge' | 'outline-edge' | 'outline-shadow' | 'secondary-edge' | 'destructive-edge'
  | 'chart-1' | 'chart-2' | 'chart-3' | 'chart-4' | 'chart-5'

const OKLCH = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)(%?)\s+([\d.]+|none)(?:deg)?\s*(?:\/\s*([\d.]+)(%?)\s*)?\)$/i
const HEX = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i

function format(rgb: number[], ownAlpha: number, alpha?: number): string {
  const channels = rgb.join(', ')
  const finalAlpha = ownAlpha * (alpha ?? 1)
  return finalAlpha < 1 ? `rgba(${channels}, ${finalAlpha})` : `rgb(${channels})`
}

function hexToRgb(hex: string, alpha?: number): string {
  let digits = hex.slice(1)
  if (digits.length <= 4) digits = digits.replace(/./g, '$&$&')

  const [r, g, b, a = 255] = (digits.match(/../g) ?? []).map((pair) => parseInt(pair, 16))
  return format([r, g, b], a / 255, alpha)
}

function channel(linear: number): number {
  const v = Math.min(1, Math.max(0, linear))
  return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))
}

/** Converts a hex or `oklch()` color to `rgb()`/`rgba()`; any other format is returned unchanged. */
export function cssColorToRgb(value: string, alpha?: number): string {
  const color = value.trim()
  if (HEX.test(color)) return hexToRgb(color, alpha)

  const m = OKLCH.exec(color)
  if (!m) return value

  const lightness = Number(m[1]) / (m[2] ? 100 : 1)
  const chroma = m[4] ? (Number(m[3]) / 100) * 0.4 : Number(m[3])
  const hue = m[5] === 'none' ? 0 : (Number(m[5]) * Math.PI) / 180
  const a = chroma * Math.cos(hue)
  const b = chroma * Math.sin(hue)

  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const mm = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3

  const rgb = [
    channel(4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s),
    channel(-1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s),
    channel(-0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s),
  ]

  const ownAlpha = m[6] ? Number(m[6]) / (m[7] ? 100 : 1) : 1
  return format(rgb, ownAlpha, alpha)
}

/** Current value of a color token as `rgb()`/`rgba()`. Not reactive. */
export function resolveTokenColor(token: ColorToken, alpha?: number): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(`--${token}`)
  return cssColorToRgb(raw, alpha)
}
