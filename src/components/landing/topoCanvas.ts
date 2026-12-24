/**
 * Decorative topographic background of the landing page maps (root issue #189, D127).
 * Colors come from the `--lp-*` variables of the surrounding `.lp-root` (D105).
 */
export interface TopoOptions {
  /** Mirrors the terrain horizontally, so two maps on one page do not look the same. */
  flip?: boolean
  /** The two roads and the A–F / 1–4 grid lines on top of the contours. */
  overlays?: boolean
}

/** Peaks as [x, y, height, spread x, spread y], positions in fractions of the canvas. */
const PEAKS = [
  [0.2, 0.75, 1, 0.2, 0.18],
  [0.34, 0.82, 0.6, 0.12, 0.15],
  [0.72, 0.22, 0.85, 0.2, 0.2],
  [0.9, 0.55, 0.6, 0.15, 0.25],
  [0.45, 0.15, 0.45, 0.2, 0.12],
  [0.6, 0.8, 0.5, 0.18, 0.14],
] as const

const CELL = 7
const CONTOUR_LEVELS = 18
const CONTOUR_STEP = 0.062

export function drawTopo(canvas: HTMLCanvasElement, { flip = false, overlays = true }: TopoOptions = {}): void {
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  const g = canvas.getContext('2d')
  if (!g || !width || !height) return

  const ratio = window.devicePixelRatio || 1
  canvas.width = width * ratio
  canvas.height = height * ratio
  g.scale(ratio, ratio)

  const styles = getComputedStyle(canvas.closest('.lp-root') ?? canvas)
  const color = (name: string) => styles.getPropertyValue(name).trim()

  const elevation = (x: number, y: number) => {
    const u = flip ? 1 - x / width : x / width
    const v = y / height
    const peaks = PEAKS.reduce(
      (sum, [a, b, h, sx, sy]) => sum + h * Math.exp(-(((u - a) / sx) ** 2 + ((v - b) / sy) ** 2)),
      0,
    )
    return peaks + 0.06 * Math.sin(u * 19 + Math.sin(v * 11) * 2) * Math.sin(v * 17 + u * 5)
  }

  const columns = Math.ceil(width / CELL) + 1
  const rows = Math.ceil(height / CELL) + 1
  const field = Array.from({ length: rows }, (_, j) =>
    Array.from({ length: columns }, (_, i) => elevation(i * CELL, j * CELL)),
  )
  const at = (i: number, j: number) => field[j]![i]!

  g.fillStyle = color('--lp-paper')
  g.fillRect(0, 0, width, height)
  g.fillStyle = color('--lp-sand')
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < columns - 1; i++) {
      const value = at(i, j)
      if (value <= 0.25) continue
      g.globalAlpha = value > 0.6 ? 1 : 0.55
      g.fillRect(i * CELL, j * CELL, CELL + 0.5, CELL + 0.5)
    }
  }

  g.globalAlpha = 1
  g.strokeStyle = color('--lp-contour')
  for (let n = 1; n <= CONTOUR_LEVELS; n++) {
    const level = n * CONTOUR_STEP
    g.lineWidth = n % 5 ? 0.7 : 1.7
    g.beginPath()
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < columns - 1; i++) {
        const x = i * CELL
        const y = j * CELL
        const corners = [
          [x, y, at(i, j)],
          [x + CELL, y, at(i + 1, j)],
          [x + CELL, y + CELL, at(i + 1, j + 1)],
          [x, y + CELL, at(i, j + 1)],
        ] as const
        // Marching squares: join the points where the level crosses the cell edges, in pairs.
        let open = false
        corners.forEach(([ax, ay, a], k) => {
          const [bx, by, b] = corners[(k + 1) % 4]!
          if (a > level === b > level) return
          const share = (level - a) / (b - a)
          const px = ax + (bx - ax) * share
          const py = ay + (by - ay) * share
          if (open) g.lineTo(px, py)
          else g.moveTo(px, py)
          open = !open
        })
      }
    }
    g.stroke()
  }

  if (!overlays) return

  g.lineCap = 'round'
  g.strokeStyle = color('--lp-ink')
  g.globalAlpha = 0.55
  g.lineWidth = 3
  g.beginPath()
  g.moveTo(0, height * 0.55)
  g.bezierCurveTo(width * 0.3, height * 0.4, width * 0.5, height * 0.68, width, height * 0.4)
  g.moveTo(width * 0.55, 0)
  g.bezierCurveTo(width * 0.45, height * 0.3, width * 0.55, height * 0.7, width * 0.38, height)
  g.stroke()

  g.globalAlpha = 0.3
  g.lineWidth = 1
  g.beginPath()
  for (let i = 1; i < 6; i++) {
    g.moveTo((width * i) / 6, 0)
    g.lineTo((width * i) / 6, height)
  }
  for (let j = 1; j < 4; j++) {
    g.moveTo(0, (height * j) / 4)
    g.lineTo(width, (height * j) / 4)
  }
  g.stroke()
  g.globalAlpha = 1
}

/** Draws now and again on every size change. Call the returned function on unmount. */
export function observeTopo(canvas: HTMLCanvasElement, options?: TopoOptions): () => void {
  // A ResizeObserver also reports once when it starts observing.
  const observer = new ResizeObserver(() => drawTopo(canvas, options))
  observer.observe(canvas)
  return () => observer.disconnect()
}
