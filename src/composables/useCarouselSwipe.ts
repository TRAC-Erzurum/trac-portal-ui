import { onScopeDispose, ref, watch, type Ref } from 'vue'

const SWIPE_MAX_THRESHOLD_PX = 40
const SWIPE_WIDTH_RATIO = 0.2
const SWIPE_AXIS_LOCK_PX = 8
const SWIPE_CLICK_SUPPRESS_MS = 400

export type CarouselSwipeStep = -1 | 0 | 1

export interface CarouselSwipeOptions {
  /** Swipes are handled only while this returns true (more than one item). */
  isEnabled: () => boolean
  /** Called once a horizontal drag is locked in (autoplay should stop here). */
  onStart: () => void
  /** Called when a horizontal drag ends. Step is -1 (prev), 1 (next) or 0 (snap back). */
  onEnd: (step: CarouselSwipeStep) => void
}

interface GestureState {
  source: 'touch' | 'mouse'
  pointerId: number | null
  startX: number
  startY: number
  width: number
  axis: 'pending' | 'horizontal'
}

/**
 * Horizontal swipe for a carousel viewport.
 * Touch uses touch events (non-passive touchmove so a locked horizontal drag
 * can stop the page from scrolling sideways). Mouse uses pointer events and
 * captures the pointer only after the drag locks, so plain clicks still reach links.
 * Vertical movement is left to the page scroll.
 */
export function useCarouselSwipe(viewport: Readonly<Ref<HTMLElement | null>>, options: CarouselSwipeOptions) {
  const dragOffset = ref(0)
  const isDragging = ref(false)

  let gesture: GestureState | null = null
  let suppressClick = false
  let suppressTimer: ReturnType<typeof setTimeout> | null = null
  let attachedEl: HTMLElement | null = null

  function clearClickSuppression() {
    suppressClick = false
    if (suppressTimer) clearTimeout(suppressTimer)
    suppressTimer = null
  }

  function armClickSuppression() {
    clearClickSuppression()
    suppressClick = true
    suppressTimer = setTimeout(clearClickSuppression, SWIPE_CLICK_SUPPRESS_MS)
  }

  function begin(source: GestureState['source'], x: number, y: number, pointerId: number | null) {
    // A gesture still pending (e.g. a mouse released outside the viewport before the drag locked)
    // is stale: replace it. A locked horizontal drag is still in progress and wins.
    if (gesture?.axis === 'horizontal' || !options.isEnabled()) return
    gesture = {
      source,
      pointerId,
      startX: x,
      startY: y,
      width: viewport.value?.clientWidth ?? 0,
      axis: 'pending',
    }
  }

  function move(x: number, y: number, preventDefault: () => void) {
    const state = gesture
    if (!state) return
    const dx = x - state.startX
    const dy = y - state.startY

    if (state.axis === 'pending') {
      if (Math.abs(dx) < SWIPE_AXIS_LOCK_PX && Math.abs(dy) < SWIPE_AXIS_LOCK_PX) return
      if (Math.abs(dy) > Math.abs(dx)) {
        // Vertical gesture: hand it back to the page scroll.
        gesture = null
        return
      }
      state.axis = 'horizontal'
      isDragging.value = true
      window.getSelection()?.removeAllRanges()
      if (state.source === 'mouse' && state.pointerId !== null) {
        try {
          viewport.value?.setPointerCapture(state.pointerId)
        } catch {
          // Capture is best-effort; the window-level pointer events still arrive.
        }
      }
      options.onStart()
    }

    preventDefault()
    dragOffset.value = dx
  }

  function finish(cancelled: boolean) {
    const state = gesture
    gesture = null
    if (!state || state.axis !== 'horizontal') return

    const threshold = Math.min(SWIPE_MAX_THRESHOLD_PX, state.width * SWIPE_WIDTH_RATIO)
    const dx = dragOffset.value
    let step: CarouselSwipeStep = 0
    if (!cancelled && Math.abs(dx) >= threshold) step = dx < 0 ? 1 : -1

    isDragging.value = false
    dragOffset.value = 0
    // A real drag must not also fire a click on the slide content.
    armClickSuppression()
    options.onEnd(step)
  }

  function onTouchStart(event: TouchEvent) {
    if (event.touches.length !== 1) {
      // A second finger cancels the swipe in progress; it must not commit as a release.
      if (gesture?.source === 'touch') finish(true)
      return
    }
    const touch = event.touches[0]
    clearClickSuppression()
    begin('touch', touch.clientX, touch.clientY, null)
  }

  function onTouchMove(event: TouchEvent) {
    if (gesture?.source !== 'touch') return
    if (event.touches.length !== 1) {
      finish(true)
      return
    }
    const touch = event.touches[0]
    move(touch.clientX, touch.clientY, () => {
      if (event.cancelable) event.preventDefault()
    })
  }

  function onTouchEnd() {
    if (gesture?.source === 'touch') finish(false)
  }

  function onTouchCancel() {
    if (gesture?.source === 'touch') finish(true)
  }

  function onPointerDown(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    clearClickSuppression()
    begin('mouse', event.clientX, event.clientY, event.pointerId)
  }

  function onPointerMove(event: PointerEvent) {
    if (gesture?.source !== 'mouse' || event.pointerId !== gesture.pointerId) return
    // The button was released outside the viewport, so pointerup never arrived. Drop the gesture
    // (a locked drag snaps back) instead of letting a button-less hover continue it.
    if ((event.buttons & 1) === 0) {
      finish(true)
      return
    }
    move(event.clientX, event.clientY, () => event.preventDefault())
  }

  function onPointerUp(event: PointerEvent) {
    if (gesture?.source !== 'mouse' || event.pointerId !== gesture.pointerId) return
    finish(false)
  }

  function onPointerCancel(event: PointerEvent) {
    if (gesture?.source !== 'mouse' || event.pointerId !== gesture.pointerId) return
    finish(true)
  }

  /** Native image and link drags would otherwise take over the gesture. */
  function onDragStart(event: DragEvent) {
    event.preventDefault()
  }

  /** Bound in the template with `@click.capture`, so it runs before slot content handlers. */
  function onClickCapture(event: MouseEvent) {
    if (!suppressClick) return
    clearClickSuppression()
    event.preventDefault()
    event.stopPropagation()
  }

  function attach(el: HTMLElement) {
    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd, { passive: true })
    el.addEventListener('touchcancel', onTouchCancel, { passive: true })
    el.addEventListener('pointerdown', onPointerDown)
    el.addEventListener('pointermove', onPointerMove)
    el.addEventListener('pointerup', onPointerUp)
    el.addEventListener('pointercancel', onPointerCancel)
    el.addEventListener('dragstart', onDragStart)
    attachedEl = el
  }

  function detach(el: HTMLElement) {
    el.removeEventListener('touchstart', onTouchStart)
    el.removeEventListener('touchmove', onTouchMove)
    el.removeEventListener('touchend', onTouchEnd)
    el.removeEventListener('touchcancel', onTouchCancel)
    el.removeEventListener('pointerdown', onPointerDown)
    el.removeEventListener('pointermove', onPointerMove)
    el.removeEventListener('pointerup', onPointerUp)
    el.removeEventListener('pointercancel', onPointerCancel)
    el.removeEventListener('dragstart', onDragStart)
    attachedEl = null
  }

  // The viewport sits behind v-if/v-else, so it may mount after setup or be replaced mid-drag.
  watch(
    viewport,
    (el) => {
      if (attachedEl) detach(attachedEl)
      const wasDragging = gesture?.axis === 'horizontal'
      gesture = null
      if (wasDragging) {
        // The drag cannot finish on a removed element: reset it and let the owner resume (snap back).
        isDragging.value = false
        dragOffset.value = 0
        options.onEnd(0)
      }
      if (el) attach(el)
    },
    { flush: 'post' },
  )

  onScopeDispose(() => {
    if (attachedEl) detach(attachedEl)
    gesture = null
    clearClickSuppression()
  })

  return { dragOffset, isDragging, onClickCapture }
}
