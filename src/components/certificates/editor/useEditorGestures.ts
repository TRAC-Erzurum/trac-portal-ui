/**
 * Pointer handling of the editor canvas (mouse, touch and pen): move and resize elements, pan,
 * pinch zoom and two-finger pan. The viewport has `touch-action: none` and captures the pointer.
 */
import { shallowRef, type Ref } from 'vue'
import type { Box, EditorElement, ResizeHandle } from './editor-types'
import { dragBox, snapLines, type SnapLines } from './snapping'

/** Snap distance in screen pixels, constant at any zoom. */
const SNAP_PX = 6

export interface GestureOptions {
  viewport: Readonly<Ref<HTMLElement | null>>
  elements: () => EditorElement[]
  selectedUid: () => number | null
  /** Preview mode allows only panning and zooming. */
  readonly: () => boolean
  snap: () => boolean
  stageSize: () => { width: number; height: number }
  canPan: () => boolean
  pan: () => { x: number; y: number }
  setPan: (pan: { x: number; y: number }) => void
  zoom: () => number
  setZoom: (zoom: number) => void
  select: (uid: number | null) => void
  /** `first` marks the first change of a drag, so that the whole drag is one undo step. */
  change: (uid: number, box: Box, first: boolean) => void
}

interface Drag {
  kind: 'move' | 'resize' | 'pan'
  startX: number
  startY: number
  threshold: number
  moved: boolean
  changed: boolean
  pan: { x: number; y: number }
  uid?: number
  handle?: ResizeHandle
  from?: Box
  lines?: SnapLines
}

interface Pinch {
  distance: number
  zoom: number
  /** From the stage center to the point between the fingers. */
  offsetX: number
  offsetY: number
}

export function useEditorGestures(options: GestureOptions) {
  const guides = shallowRef<SnapLines>({ x: [], y: [] })
  const pointers = new Map<number, { x: number; y: number }>()
  let drag: Drag | null = null
  let pinch: Pinch | null = null

  /** Center of the viewport in client coordinates. */
  function viewportCenter() {
    const rect = options.viewport.value!.getBoundingClientRect()
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
  }

  function twoFingers() {
    const [a, b] = [...pointers.values()]
    return {
      distance: Math.hypot(a!.x - b!.x, a!.y - b!.y) || 1,
      x: (a!.x + b!.x) / 2,
      y: (a!.y + b!.y) / 2,
    }
  }

  function startPinch() {
    const fingers = twoFingers()
    const center = viewportCenter()
    const pan = options.pan()
    drag = null
    guides.value = { x: [], y: [] }
    pinch = {
      distance: fingers.distance,
      zoom: options.zoom(),
      offsetX: fingers.x - center.x - pan.x,
      offsetY: fingers.y - center.y - pan.y,
    }
  }

  function onPointerDown(event: PointerEvent) {
    const viewport = options.viewport.value
    if (!viewport || (event.pointerType === 'mouse' && event.button !== 0)) return
    event.preventDefault()
    // preventDefault keeps a text input focused; move the focus to the canvas for the shortcuts.
    viewport.focus({ preventScroll: true })
    viewport.setPointerCapture(event.pointerId)
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.size === 2) startPinch()
    if (pointers.size > 1) return

    const target = event.target as HTMLElement
    const handle = target.closest<HTMLElement>('[data-handle]')?.dataset.handle as ResizeHandle | undefined
    const uidValue = target.closest<HTMLElement>('[data-uid]')?.dataset.uid
    const uid = handle ? options.selectedUid() : uidValue ? Number(uidValue) : null
    const element = options.readonly() ? undefined : options.elements().find((el) => el.uid === uid)

    const base = {
      startX: event.clientX,
      startY: event.clientY,
      threshold: event.pointerType === 'mouse' ? 3 : 6,
      moved: false,
      changed: false,
      pan: { ...options.pan() },
    }
    if (!element) {
      drag = { ...base, kind: 'pan' }
      return
    }
    options.select(element.uid)
    const { x, y, boxWidth, boxHeight } = element
    drag = {
      ...base,
      kind: handle ? 'resize' : 'move',
      uid: element.uid,
      handle,
      from: { x, y, boxWidth, boxHeight },
      lines: snapLines(options.elements().filter((el) => el.uid !== element.uid)),
    }
  }

  function onPointerMove(event: PointerEvent) {
    if (!pointers.has(event.pointerId)) return
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })

    if (pinch) {
      if (pointers.size < 2) return
      const fingers = twoFingers()
      const center = viewportCenter()
      const before = pinch.zoom
      options.setZoom(pinch.zoom * (fingers.distance / pinch.distance))
      const ratio = options.zoom() / before
      options.setPan({
        x: fingers.x - center.x - pinch.offsetX * ratio,
        y: fingers.y - center.y - pinch.offsetY * ratio,
      })
      return
    }

    if (!drag) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (!drag.moved && Math.hypot(dx, dy) < drag.threshold) return
    drag.moved = true

    if (drag.kind === 'pan') {
      if (options.canPan()) options.setPan({ x: drag.pan.x + dx, y: drag.pan.y + dy })
      return
    }

    const { width, height } = options.stageSize()
    if (!width || !height || !drag.from || drag.uid === undefined) return
    const result = dragBox(
      drag.from,
      drag.handle ?? null,
      (dx / width) * 100,
      (dy / height) * 100,
      options.snap() && drag.lines
        ? { lines: drag.lines, thresholdX: (SNAP_PX / width) * 100, thresholdY: (SNAP_PX / height) * 100 }
        : null,
    )
    guides.value = result.guides
    const current = options.elements().find((el) => el.uid === drag!.uid)
    if (
      !current ||
      (current.x === result.box.x && current.y === result.box.y &&
        current.boxWidth === result.box.boxWidth && current.boxHeight === result.box.boxHeight)
    ) return
    options.change(drag.uid, result.box, !drag.changed)
    drag.changed = true
  }

  function onPointerUp(event: PointerEvent) {
    if (!pointers.delete(event.pointerId)) return
    // A tap on empty canvas clears the selection.
    if (drag?.kind === 'pan' && !drag.moved && event.type === 'pointerup') options.select(null)
    // After a pinch the remaining finger does nothing until it is lifted.
    if (pointers.size === 0) pinch = null
    drag = null
    guides.value = { x: [], y: [] }
  }

  return { guides, onPointerDown, onPointerMove, onPointerUp }
}
