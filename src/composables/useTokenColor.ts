import { useThemeStore } from '@/stores/theme'
import { resolveTokenColor, type ColorToken } from '@/lib/css-color'

/**
 * Returns a function that resolves a color token to an `rgb()`/`rgba()` string for ECharts and
 * Leaflet. Call it inside a `computed`, `watchEffect` or template: it tracks the active theme, so
 * the result is recomputed when the theme changes.
 */
export function useTokenColor() {
  const themeStore = useThemeStore()

  return (token: ColorToken, alpha?: number): string => {
    // Read only to register the theme as a reactive dependency.
    void themeStore.effectiveTheme
    return resolveTokenColor(token, alpha)
  }
}
