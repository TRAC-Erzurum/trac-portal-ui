import rajdhaniLight from '@/assets/fonts/Rajdhani-Light.ttf?url'
import rajdhaniRegular from '@/assets/fonts/Rajdhani-Regular.ttf?url'
import rajdhaniMedium from '@/assets/fonts/Rajdhani-Medium.ttf?url'
import rajdhaniSemiBold from '@/assets/fonts/Rajdhani-SemiBold.ttf?url'
import rajdhaniBold from '@/assets/fonts/Rajdhani-Bold.ttf?url'

export const REPORT_EXPORT_WIDTH = 960

const RAJDHANI_FACES: ReadonlyArray<[weight: number, url: string]> = [
  [300, rajdhaniLight],
  [400, rajdhaniRegular],
  [500, rajdhaniMedium],
  [600, rajdhaniSemiBold],
  [700, rajdhaniBold],
]

/** Weights the report actually renders; these are loaded before capture/print. */
const REPORT_FONT_WEIGHTS = [400, 600, 700]

/**
 * `@font-face` rules for Rajdhani with absolute URLs, so they resolve inside the
 * html2canvas clone iframe and the `about:blank` print window.
 */
export function getReportFontFaceStyles(baseUrl: string = document.baseURI): string {
  return RAJDHANI_FACES.map(([weight, url]) =>
    `@font-face { font-family: 'Rajdhani'; src: url('${new URL(url, baseUrl).href}') format('truetype'); font-weight: ${weight}; font-style: normal; font-display: block; }`,
  ).join('\n')
}

/** Loads the report's Rajdhani weights in `doc`. Never throws: a font failure must not break the export. */
export async function loadReportFonts(doc: Document): Promise<void> {
  try {
    await Promise.all(REPORT_FONT_WEIGHTS.map(weight => doc.fonts.load(`${weight} 16px Rajdhani`)))
    await doc.fonts.ready
  } catch {
    // Fall back to whatever font is available.
  }
}

export function getReportExportStyles(width: number = REPORT_EXPORT_WIDTH): string {
  return `
.report-container, .report-container * { box-sizing: border-box; font-family: 'Rajdhani', system-ui, -apple-system, sans-serif !important; }
.report-container { background: #ffffff !important; color: #000000 !important; min-height: 100vh; padding: 2rem; display: flex; flex-direction: column; width: ${width}px !important; min-width: ${width}px !important; }
.report-header { display: flex; flex-direction: column; align-items: stretch; gap: 0.75rem; margin-bottom: 1.5rem; background: transparent !important; }
.report-top { display: flex; align-items: center; justify-content: center; gap: 0.75rem; background: transparent !important; }
.report-logo-wrap { flex-shrink: 0; width: 80px; height: 80px; display: flex; align-items: center; justify-content: center; background: transparent !important; }
.report-logo { max-width: 100%; max-height: 100%; width: auto; height: auto; object-fit: contain; object-position: center; display: block; background: transparent !important; }
.branch-title { margin: 0; font-weight: 700; font-size: 1.5rem; text-align: center; color: #000000 !important; background: transparent !important; }
.net-title { text-align: center; font-weight: 700; font-size: 1.25rem; margin: 0; color: #000000 !important; background: transparent !important; }
.header-meta { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 0.5rem; align-items: center; font-weight: 600; background: transparent !important; }
.header-meta-item { padding: 0.25rem 0; color: #000000 !important; background: transparent !important; }
.header-meta-left { text-align: left !important; }
.header-meta-center { text-align: center !important; }
.header-meta-right { text-align: right !important; }
.tables-container { flex: 1; width: 100%; margin-bottom: 2rem; background: transparent !important; }
.no-attendees-warning { text-align: center; margin: 20px 0; font-size: 1.125rem; color: #000000 !important; background: transparent !important; }
.no-attendees-warning strong { color: #dc2626 !important; background: transparent !important; }
.attendees-table { border-collapse: collapse; width: 100%; min-width: 560px; font-size: 0.875rem; color: #000000 !important; background: #ffffff !important; table-layout: fixed; }
.attendees-col-index { width: 3ch; }
.attendees-col-call-sign { width: var(--attendees-call-sign-col-width, 12ch); }
.attendees-col-operator { width: 25%; }
.attendees-col-qth { width: 25%; }
.attendees-col-signal { width: 5ch; }
.attendees-col-join-time { width: 16ch; }
.attendees-thead-tr { background: #f4f4f5 !important; }
.attendees-thead-tr * { background: #f4f4f5 !important; color: #000000 !important; }
.attendees-th { border: 1px solid #d4d4d8 !important; padding: 0.5rem 0.75rem; text-align: left; font-weight: 600; background: #f4f4f5 !important; color: #000000 !important; white-space: nowrap !important; vertical-align: middle !important; overflow: hidden !important; text-overflow: clip !important; }
.attendees-tbody-tr { background: #ffffff !important; }
.attendees-tbody-tr * { background: #ffffff !important; color: #000000 !important; }
.attendees-td { border: 1px solid #d4d4d8 !important; padding: 0.5rem 0.75rem; text-align: left; background: transparent !important; color: #000000 !important; vertical-align: middle !important; white-space: nowrap !important; overflow: hidden !important; text-overflow: clip !important; }
.attendees-td-bold { font-weight: 600 !important; }
.attendees-tfoot { background: #fafafa !important; }
.attendees-tfoot * { background: #fafafa !important; color: #000000 !important; }
.attendees-tfoot .attendees-td { border: 1px solid #d4d4d8 !important; background: #fafafa !important; }
.attendees-tfoot-label { font-weight: 600 !important; text-align: right !important; white-space: nowrap !important; width: 1% !important; }
.attendees-tfoot-value { text-align: left !important; }
.city-stats { margin-top: 1.5rem; background: #ffffff !important; color: #000000 !important; }
.city-stats-title { margin: 0 0 0.25rem; font-weight: 700; font-size: 1.125rem; color: #000000 !important; background: transparent !important; }
.city-stats-count { margin: 0 0 0.5rem; font-weight: 600; font-size: 0.875rem; color: #000000 !important; background: transparent !important; }
.city-stats-list { list-style: none; margin: 0; padding: 0; border-top: 1px solid #d4d4d8; font-size: 0.875rem; color: #000000 !important; background: #ffffff !important; }
.city-stats-list-multi { column-count: 2; column-gap: 1.5rem; }
.city-stats-list-triple { column-count: 3; }
.city-stats-item { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 0.25rem 0.5rem; border-bottom: 1px solid #d4d4d8; break-inside: avoid; color: #000000 !important; background: #ffffff !important; }
.city-stats-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.city-stats-value { flex-shrink: 0; font-weight: 600; }
`
}
