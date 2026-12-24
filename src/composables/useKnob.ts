/**
 * Rotary knob behaviour of the landing page radio (root issue #189, D119, D122):
 * drag around the centre, wheel and arrow keys. ARIA attributes belong to the component.
 */
import { onScopeDispose, ref, watch, type Ref } from 'vue'

export interface KnobOptions {
  /** Degrees per step. */
  step: number
  /** Initial angle in degrees. */
  initial: number
  /** The angle is clamped when both min and max are given; endless otherwise. */
  min?: number
  max?: number
  /** Home/End go to min/max. */
  homeEnd?: boolean
  /** Fired once per step crossed by drag, wheel or key. */
  onStep?: (dir: 1 | -1) => void
  /** Any user interaction: pointerdown, wheel or key. */
  onInteract?: () => void
}

const KEY_DIRECTIONS: Record<string, 1 | -1> = {
  ArrowUp: 1,
  ArrowRight: 1,
  ArrowDown: -1,
  ArrowLeft: -1,
}

export function useKnob(el: Ref<HTMLElement | null>, opts: KnobOptions) {
  const range = opts.min != null && opts.max != null ? { min: opts.min, max: opts.max } : null
  const clamp = (deg: number) => (range ? Math.min(range.max, Math.max(range.min, deg)) : deg)

  const angle = ref(clamp(opts.initial))
  const dragging = ref(false)

  /** Rotation not yet reported as a step. */
  let pending = 0
  let frame = 0

  function cancelAnimation() {
    cancelAnimationFrame(frame)
    frame = 0
  }

  function setAngle(deg: number) {
    cancelAnimation()
    pending = 0
    angle.value = clamp(deg)
  }

  function animateTo(deg: number, ms: number, onDone?: () => void) {
    cancelAnimation()
    pending = 0
    const from = angle.value
    const to = clamp(deg)
    if (ms <= 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      angle.value = to
      onDone?.()
      return
    }
    const start = performance.now()
    const tick = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - start) / ms))
      // ease-in-out
      const eased = progress < 0.5 ? 2 * progress * progress : 1 - (-2 * progress + 2) ** 2 / 2
      angle.value = from + (to - from) * eased
      if (progress < 1) {
        frame = requestAnimationFrame(tick)
        return
      }
      frame = 0
      onDone?.()
    }
    frame = requestAnimationFrame(tick)
  }

  /** Turns by a dragged amount and reports every step it crosses. */
  function turn(delta: number) {
    const next = clamp(angle.value + delta)
    pending += next - angle.value
    angle.value = next
    const steps = Math.trunc(pending / opts.step)
    pending -= steps * opts.step
    for (let i = 0; i < Math.abs(steps); i++) opts.onStep?.(steps > 0 ? 1 : -1)
  }

  /** One wheel or key step. */
  function nudge(dir: 1 | -1) {
    cancelAnimation()
    pending = 0
    const next = clamp(angle.value + dir * opts.step)
    if (next === angle.value) return
    angle.value = next
    opts.onStep?.(dir)
  }

  /** Home/End: jumps to a limit, reporting the steps on the way. */
  function jumpTo(target: number) {
    cancelAnimation()
    const delta = target - angle.value
    angle.value = target
    pending = 0
    const steps = Math.ceil(Math.abs(delta) / opts.step)
    for (let i = 0; i < steps; i++) opts.onStep?.(delta > 0 ? 1 : -1)
  }

  function attach(target: HTMLElement): () => void {
    let pointer: number | null = null
    let last = 0
    let centre = { x: 0, y: 0 }
    const angleAt = (event: PointerEvent) =>
      (Math.atan2(event.clientY - centre.y, event.clientX - centre.x) * 180) / Math.PI

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || pointer !== null) return
      event.preventDefault()
      opts.onInteract?.()
      cancelAnimation()
      target.focus({ preventScroll: true })
      const rect = target.getBoundingClientRect()
      centre = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      pointer = event.pointerId
      last = angleAt(event)
      pending = 0
      dragging.value = true
      target.setPointerCapture(event.pointerId)
    }
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return
      event.preventDefault()
      const current = angleAt(event)
      let delta = (current - last) % 360
      if (delta > 180) delta -= 360
      else if (delta <= -180) delta += 360
      last = current
      turn(delta)
    }
    const onPointerEnd = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return
      pointer = null
      dragging.value = false
    }
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      if (!event.deltaY) return
      opts.onInteract?.()
      nudge(event.deltaY < 0 ? 1 : -1)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const dir = KEY_DIRECTIONS[event.key]
      const limit =
        opts.homeEnd && range ? (event.key === 'Home' ? range.min : event.key === 'End' ? range.max : null) : null
      if (!dir && limit === null) return
      event.preventDefault()
      opts.onInteract?.()
      if (dir) nudge(dir)
      else if (limit !== null) jumpTo(limit)
    }
    const onTouch = (event: TouchEvent) => event.preventDefault()

    const listeners = new AbortController()
    const { signal } = listeners
    target.addEventListener('pointerdown', onPointerDown, { signal })
    target.addEventListener('pointermove', onPointerMove, { signal })
    target.addEventListener('pointerup', onPointerEnd, { signal })
    target.addEventListener('pointercancel', onPointerEnd, { signal })
    target.addEventListener('lostpointercapture', onPointerEnd, { signal })
    target.addEventListener('wheel', onWheel, { signal, passive: false })
    target.addEventListener('keydown', onKeyDown, { signal })
    target.addEventListener('touchstart', onTouch, { signal, passive: false })
    target.addEventListener('touchmove', onTouch, { signal, passive: false })

    return () => {
      listeners.abort()
      dragging.value = false
    }
  }

  watch(
    el,
    (target, _previous, onCleanup) => {
      if (target) onCleanup(attach(target))
    },
    { immediate: true, flush: 'post' },
  )
  onScopeDispose(cancelAnimation)

  return { angle, setAngle, animateTo, cancelAnimation, dragging }
}
