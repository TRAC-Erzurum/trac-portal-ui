// Symbol sheets from https://github.com/hessu/aprs-symbols, see COPYRIGHT.md next to them.
import primarySheet from '@/assets/aprs-symbols/aprs-symbols-24-0@2x.png'
import alternateSheet from '@/assets/aprs-symbols/aprs-symbols-24-1@2x.png'
import overlaySheet from '@/assets/aprs-symbols/aprs-symbols-24-2@2x.png'
import type { AprsSymbolCode } from '@/types/aprs'

const CELL = 24
const COLUMNS = 16

export const SYMBOL_BACKGROUND_SIZE = `${COLUMNS * CELL}px ${6 * CELL}px`

export interface AprsSymbolLayer {
  sheet: string
  position: string
}

/** Position of a character's cell; `null` outside the sheet ('!' to '~'). */
function cell(char: string): string | null {
  const index = char.charCodeAt(0) - 33
  if (char.length !== 1 || !(index >= 0 && index <= 93)) return null
  return `-${(index % COLUMNS) * CELL}px -${Math.floor(index / COLUMNS) * CELL}px`
}

/** Sheet cells that draw a symbol, the first one on top; `null` when it cannot be drawn. */
export function aprsSymbolLayers(symbol: AprsSymbolCode | null): AprsSymbolLayer[] | null {
  if (!symbol) return null
  const { table, code } = symbol
  const position = cell(code)
  if (!position) return null

  if (table === '/') return [{ sheet: primarySheet, position }]
  if (table === '\\') return [{ sheet: alternateSheet, position }]
  if (/^[0-9A-Za-z]$/.test(table)) {
    return [{ sheet: overlaySheet, position: cell(table)! }, { sheet: alternateSheet, position }]
  }
  return null
}
