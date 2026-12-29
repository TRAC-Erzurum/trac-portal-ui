import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'
import { useMediaQuery, useMutationObserver } from '@vueuse/core'

/** Elements that take a stretched card's extra height; their natural height is their `min-height`. */
const GROW = '[data-grow]'

/**
 * Two gapless columns on wide screens. Each child of `board` goes, in DOM order, to the shorter
 * column; the last card of each column stretches to the common bottom. Cards are only placed with
 * CSS grid lines (1px rows), never moved in the DOM, so they do not remount.
 * A card's column depends on the cards before it only, so re-measuring cannot oscillate.
 */
export function useBalancedColumns(board: Readonly<Ref<HTMLElement | null>>, gap = 24) {
  const wide = useMediaQuery('(min-width: 1024px)')
  let frame = 0
  let resizes: ResizeObserver | undefined

  function naturalHeight(card: HTMLElement) {
    let height = card.offsetHeight
    for (const grow of card.querySelectorAll<HTMLElement>(GROW)) {
      resizes?.observe(grow)
      height -= Math.max(0, grow.offsetHeight - (parseFloat(getComputedStyle(grow).minHeight) || 0))
    }
    return height
  }

  function place() {
    const cards = Array.from(board.value?.children ?? []) as HTMLElement[]
    for (const card of cards) resizes?.observe(card)
    if (!wide.value) {
      for (const card of cards) card.style.gridArea = card.style.alignSelf = ''
      return
    }
    // Measured before any placement changes; empty cards are hidden and take no part.
    const measured = cards
      .filter((card) => card.firstElementChild)
      .map((card) => ({ card, height: naturalHeight(card) }))
    const bottoms = [0, 0]
    const placed = measured.map(({ card, height }) => {
      const column = bottoms[0]! <= bottoms[1]! ? 0 : 1
      const top = bottoms[column]! ? bottoms[column]! + gap : 0
      bottoms[column] = top + height
      return { card, column, top, height }
    })
    const end = Math.max(...bottoms)
    for (const { card, column, top, height } of placed) {
      const last = top + height === bottoms[column]
      card.style.gridArea = `${top + 1} / ${column + 1} / ${(last ? end : top + height) + 1}`
      card.style.alignSelf = last ? 'stretch' : 'start'
    }
  }

  const schedule = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(place)
  }

  // Cards appearing or disappearing are placed before the next paint.
  useMutationObserver(board, place, { childList: true, subtree: true })
  watch(wide, place)
  onMounted(() => {
    resizes = new ResizeObserver(schedule)
    place()
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    resizes?.disconnect()
  })
}
