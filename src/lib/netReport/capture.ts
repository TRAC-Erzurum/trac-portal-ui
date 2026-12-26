import html2canvas from 'html2canvas'
import { getReportExportStyles, getReportFontFaceStyles, loadReportFonts, REPORT_EXPORT_WIDTH } from '@/lib/reportExportStyles'

export interface CaptureNetReportOptions {
  /** A report map component's exposed `loadedPromise`; map failure resolves to its no-map state. */
  mapReady?: Promise<unknown>
  backgroundColor?: string
}

/** Capture a report at its fixed 1080px export width using the shared export fonts and styles. */
export async function captureNetReportCanvas(
  element: HTMLElement | null,
  options: CaptureNetReportOptions = {},
): Promise<HTMLCanvasElement | null> {
  if (!element) return null
  await options.mapReady
  await loadReportFonts(document)
  const previous = { left: element.style.left, top: element.style.top, zIndex: element.style.zIndex }
  element.style.left = '0'
  element.style.top = '0'
  element.style.zIndex = '-1'
  // html2canvas measures font baselines with an <img> it appends to this document. The global
  // `img { display: block }` reset breaks that and draws all text too low.
  const metricsFix = document.createElement('style')
  metricsFix.textContent = 'body > div:last-child > img { display: inline-block; }'
  document.head.appendChild(metricsFix)
  try {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    return await html2canvas(element, {
      backgroundColor: options.backgroundColor ?? '#f4eedf',
      scale: 1,
      width: REPORT_EXPORT_WIDTH,
      windowWidth: REPORT_EXPORT_WIDTH,
      onclone: (clonedDoc: Document, clonedNode: Element) => {
        const head = clonedDoc.querySelector('head')
        if (head) {
          head.querySelectorAll('link[rel="stylesheet"], style').forEach((style) => style.remove())
          const style = clonedDoc.createElement('style')
          style.textContent = getReportFontFaceStyles() + getReportExportStyles(REPORT_EXPORT_WIDTH)
          head.appendChild(style)
        }
        const clone = clonedNode as HTMLElement
        clone.style.width = `${REPORT_EXPORT_WIDTH}px`
        clone.style.minWidth = `${REPORT_EXPORT_WIDTH}px`
        return loadReportFonts(clonedDoc)
      },
    })
  } finally {
    metricsFix.remove()
    element.style.left = previous.left
    element.style.top = previous.top
    element.style.zIndex = previous.zIndex
  }
}
