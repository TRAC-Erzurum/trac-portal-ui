import plexLatin400 from '@/assets/fonts/ibm-plex-sans-latin-400-normal.woff2?url'
import plexLatinExt400 from '@/assets/fonts/ibm-plex-sans-latin-ext-400-normal.woff2?url'
import plexLatin500 from '@/assets/fonts/ibm-plex-sans-latin-500-normal.woff2?url'
import plexLatinExt500 from '@/assets/fonts/ibm-plex-sans-latin-ext-500-normal.woff2?url'
import plexLatin600 from '@/assets/fonts/ibm-plex-sans-latin-600-normal.woff2?url'
import plexLatinExt600 from '@/assets/fonts/ibm-plex-sans-latin-ext-600-normal.woff2?url'
import plexLatin700 from '@/assets/fonts/ibm-plex-sans-latin-700-normal.woff2?url'
import plexLatinExt700 from '@/assets/fonts/ibm-plex-sans-latin-ext-700-normal.woff2?url'
import monoLatin500 from '@/assets/fonts/ibm-plex-mono-latin-500-normal.woff2?url'
import monoLatinExt500 from '@/assets/fonts/ibm-plex-mono-latin-ext-500-normal.woff2?url'
import monoLatin600 from '@/assets/fonts/ibm-plex-mono-latin-600-normal.woff2?url'
import monoLatinExt600 from '@/assets/fonts/ibm-plex-mono-latin-ext-600-normal.woff2?url'
import barlowLatin500 from '@/assets/fonts/barlow-semi-condensed-latin-500-normal.woff2?url'
import barlowLatinExt500 from '@/assets/fonts/barlow-semi-condensed-latin-ext-500-normal.woff2?url'
import barlowLatin600 from '@/assets/fonts/barlow-semi-condensed-latin-600-normal.woff2?url'
import barlowLatinExt600 from '@/assets/fonts/barlow-semi-condensed-latin-ext-600-normal.woff2?url'
import barlowLatin700 from '@/assets/fonts/barlow-semi-condensed-latin-700-normal.woff2?url'
import barlowLatinExt700 from '@/assets/fonts/barlow-semi-condensed-latin-ext-700-normal.woff2?url'

export const REPORT_EXPORT_WIDTH = 1080

export const REPORT_EXPORT_PALETTE = Object.freeze({
  paper: '#f4eedf',
  card: '#fbf8f0',
  sand: '#e2d9bd',
  ink: '#1d201c',
  muted: '#6b6a60',
  forest: '#34472e',
})

const BODY_FONT = 'IBM Plex Sans'
const HEADING_FONT = 'Barlow Semi Condensed'
const MONO_FONT = 'IBM Plex Mono'

const LATIN = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD'
const LATIN_EXT = 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF'

const REPORT_FACES: ReadonlyArray<[family: string, weight: number, url: string, range: string]> = [
  ['IBM Plex Sans', 400, plexLatin400, LATIN],
  ['IBM Plex Sans', 400, plexLatinExt400, LATIN_EXT],
  ['IBM Plex Sans', 500, plexLatin500, LATIN],
  ['IBM Plex Sans', 500, plexLatinExt500, LATIN_EXT],
  ['IBM Plex Sans', 600, plexLatin600, LATIN],
  ['IBM Plex Sans', 600, plexLatinExt600, LATIN_EXT],
  ['IBM Plex Sans', 700, plexLatin700, LATIN],
  ['IBM Plex Sans', 700, plexLatinExt700, LATIN_EXT],
  ['IBM Plex Mono', 500, monoLatin500, LATIN],
  ['IBM Plex Mono', 500, monoLatinExt500, LATIN_EXT],
  ['IBM Plex Mono', 600, monoLatin600, LATIN],
  ['IBM Plex Mono', 600, monoLatinExt600, LATIN_EXT],
  ['Barlow Semi Condensed', 500, barlowLatin500, LATIN],
  ['Barlow Semi Condensed', 500, barlowLatinExt500, LATIN_EXT],
  ['Barlow Semi Condensed', 600, barlowLatin600, LATIN],
  ['Barlow Semi Condensed', 600, barlowLatinExt600, LATIN_EXT],
  ['Barlow Semi Condensed', 700, barlowLatin700, LATIN],
  ['Barlow Semi Condensed', 700, barlowLatinExt700, LATIN_EXT],
]

/** Faces the report actually renders; these are loaded before capture/print. */
const REPORT_FONTS = [
  `400 16px "${BODY_FONT}"`,
  `600 16px "${BODY_FONT}"`,
  `600 16px "${HEADING_FONT}"`,
  `700 16px "${HEADING_FONT}"`,
  '500 16px "IBM Plex Mono"',
  '600 16px "IBM Plex Mono"',
]

/** Both subsets must load: the default `load()` text only matches the latin range. */
const REPORT_FONT_SAMPLE = 'AaĞğİıŞş'

/**
 * `@font-face` rules for the report fonts with absolute URLs, so they resolve inside the
 * html2canvas clone iframe and the `about:blank` print window.
 */
export function getReportFontFaceStyles(baseUrl: string = document.baseURI): string {
  return REPORT_FACES.map(([family, weight, url, range]) =>
    `@font-face { font-family: '${family}'; src: url('${new URL(url, baseUrl).href}') format('woff2'); font-weight: ${weight}; font-style: normal; font-display: block; unicode-range: ${range}; }`,
  ).join('\n')
}

/** Loads the report fonts in `doc`. Never throws: a font failure must not break the export. */
export async function loadReportFonts(doc: Document): Promise<void> {
  try {
    await Promise.all(REPORT_FONTS.map(font => doc.fonts.load(font, REPORT_FONT_SAMPLE)))
    await doc.fonts.ready
  } catch {
    // Fall back to whatever font is available.
  }
}

export function getReportExportStyles(width: number = REPORT_EXPORT_WIDTH): string {
  return `${getLegacyReportExportStyles(width)}\n${getNetReportPngStyles(width)}`
}

function getLegacyReportExportStyles(width: number): string {
  return `
.report-container { box-sizing: border-box; font-family: '${BODY_FONT}', system-ui, -apple-system, sans-serif; background: #f4eedf !important; color: #1d201c !important; min-height: 100vh; padding: 2rem; display: flex; flex-direction: column; width: ${width}px !important; min-width: ${width}px !important; }
.report-header { display: flex; flex-direction: column; align-items: stretch; gap: 0.75rem; margin-bottom: 1.5rem; background: transparent !important; }
.report-top { display: flex; align-items: center; justify-content: center; gap: 0.75rem; background: transparent !important; }
.report-logo-wrap { flex-shrink: 0; width: 80px; height: 80px; display: flex; align-items: center; justify-content: center; background: transparent !important; }
.report-logo { max-width: 100%; max-height: 100%; width: auto; height: auto; object-fit: contain; object-position: center; display: block; background: transparent !important; }
.branch-title { font-family: '${HEADING_FONT}', system-ui, sans-serif !important; margin: 0; font-weight: 700; font-size: 1.5rem; text-align: center; color: #34472e !important; background: transparent !important; }
.net-title { font-family: '${HEADING_FONT}', system-ui, sans-serif !important; text-align: center; font-weight: 700; font-size: 1.25rem; margin: 0; color: #1d201c !important; background: transparent !important; }
.header-meta { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 0.5rem; align-items: center; font-weight: 600; background: transparent !important; }
.header-meta-item { padding: 0.25rem 0; color: #1d201c !important; background: transparent !important; }
.header-meta-left { text-align: left !important; }
.header-meta-center { text-align: center !important; }
.header-meta-right { text-align: right !important; }
.tables-container { flex: 1; width: 100%; margin-bottom: 2rem; background: transparent !important; }
.no-attendees-warning { text-align: center; margin: 20px 0; font-size: 1.125rem; color: #1d201c !important; background: transparent !important; }
.no-attendees-warning strong { color: #b0352a !important; background: transparent !important; }
.attendees-table { border-collapse: collapse; width: 100%; min-width: 560px; font-size: 0.875rem; color: #1d201c !important; background: #fbf8f0 !important; table-layout: fixed; }
.attendees-col-index { width: 3ch; }
.attendees-col-call-sign { width: var(--attendees-call-sign-col-width, 12ch); }
.attendees-col-operator { width: 25%; }
.attendees-col-qth { width: 25%; }
.attendees-col-signal { width: 5ch; }
.attendees-col-join-time { width: 16ch; }
.attendees-thead-tr { background: #ebe4d0 !important; }
.attendees-thead-tr * { background: #ebe4d0 !important; color: #1d201c !important; }
.attendees-th { border: 1px solid #d8ceb2 !important; padding: 0.5rem 0.75rem; text-align: left; font-weight: 600; background: #ebe4d0 !important; color: #1d201c !important; white-space: nowrap !important; vertical-align: middle !important; overflow: hidden !important; text-overflow: clip !important; }
.attendees-tbody-tr { background: #fbf8f0 !important; }
.attendees-tbody-tr * { background: #fbf8f0 !important; color: #1d201c !important; }
.attendees-td { border: 1px solid #d8ceb2 !important; padding: 0.5rem 0.75rem; text-align: left; background: transparent !important; color: #1d201c !important; vertical-align: middle !important; white-space: nowrap !important; overflow: hidden !important; text-overflow: clip !important; }
.attendees-td-bold { font-weight: 600 !important; }
.attendees-tfoot { background: #ebe4d0 !important; }
.attendees-tfoot * { background: #ebe4d0 !important; color: #1d201c !important; }
.attendees-tfoot .attendees-td { border: 1px solid #d8ceb2 !important; background: #ebe4d0 !important; }
.attendees-tfoot-label { font-weight: 600 !important; text-align: right !important; white-space: nowrap !important; width: 1% !important; }
.attendees-tfoot-value { text-align: left !important; }
.city-stats { margin-top: 1.5rem; background: #fbf8f0 !important; color: #1d201c !important; }
.city-stats-title { font-family: '${HEADING_FONT}', system-ui, sans-serif !important; margin: 0 0 0.25rem; font-weight: 700; font-size: 1.125rem; color: #1d201c !important; background: transparent !important; }
.city-stats-count { margin: 0 0 0.5rem; font-weight: 600; font-size: 0.875rem; color: #5c5e54 !important; background: transparent !important; }
.city-stats-list { list-style: none; margin: 0; padding: 0; border-top: 1px solid #d8ceb2; font-size: 0.875rem; color: #1d201c !important; background: #fbf8f0 !important; }
.city-stats-list-multi { column-count: 2; column-gap: 1.5rem; }
.city-stats-list-triple { column-count: 3; }
.city-stats-item { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 0.25rem 0.5rem; border-bottom: 1px solid #d8ceb2; break-inside: avoid; color: #1d201c !important; background: #fbf8f0 !important; }
.city-stats-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.city-stats-value { flex-shrink: 0; font-weight: 600; }
`
}

function getNetReportPngStyles(width: number): string {
  const { paper, card, ink, muted, forest } = REPORT_EXPORT_PALETTE
  return `
.nrp-root, .nrp-root * { box-sizing: border-box; }
.nrp-root { width: ${width}px; min-width: ${width}px; min-height: 1350px; background: ${paper}; color: ${ink}; padding: 56px 58px 46px; display: flex; flex-direction: column; font-family: '${BODY_FONT}', system-ui, -apple-system, sans-serif; }
.nrp-top { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 30px; align-items: start; }
.nrp-brand { display: flex; align-items: center; gap: 14px; font-family: '${HEADING_FONT}', system-ui, sans-serif; font-weight: 600; font-size: 22px; color: ${forest}; letter-spacing: 0.06em; }
.nrp-logo { width: 56px; height: auto; flex-shrink: 0; display: block; }
.nrp-title { font-family: '${HEADING_FONT}', system-ui, sans-serif; font-weight: 700; font-size: 44px; margin: 20px 0 8px; line-height: 1.08; color: ${ink}; overflow-wrap: break-word; }
.nrp-sub { font-size: 22px; color: #3c3c36; line-height: 1.5; }
.nrp-mono { font-family: '${MONO_FONT}', ui-monospace, monospace; font-weight: 600; font-size: 21px; }
.nrp-map { display: block; }
.nrp-chips { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; justify-content: flex-end; }
.nrp-chip { border: 2px solid ${ink}; border-radius: 5px; padding: 6px 13px; font-family: '${HEADING_FONT}', system-ui, sans-serif; font-weight: 600; font-size: 21px; line-height: 1.25; color: ${ink}; background: ${card}; box-shadow: 0 3px 0 ${ink}; white-space: nowrap; }
.nrp-chip b { font-weight: 700; font-size: 27px; margin-right: 5px; }
.nrp-empty { margin-top: 30px; border-top: 3px solid ${forest}; padding: 64px 0; text-align: center; font-size: 22px; color: ${muted}; }
.nrp-list { display: grid; gap: 0 34px; margin-top: 30px; border-top: 3px solid ${forest}; padding-top: 6px; }
.nrp-list-c1 { grid-template-columns: minmax(0, 1fr); }
.nrp-list-c2 { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.nrp-num { font-family: '${MONO_FONT}', ui-monospace, monospace; font-weight: 500; font-size: 16px; color: ${muted}; }
.nrp-p1 { display: grid; grid-template-columns: 44px minmax(190px, auto) 330px minmax(0, 1fr) auto; gap: 14px; align-items: baseline; padding: 11px 0; border-bottom: 1.5px solid #e4dcc6; font-size: 23px; line-height: 1.3; }
.nrp-p1-call { font-family: '${MONO_FONT}', ui-monospace, monospace; font-weight: 600; font-size: 28px; color: ${ink}; white-space: nowrap; }
.nrp-p1-name { color: ${ink}; overflow-wrap: break-word; }
.nrp-p1-qth { color: ${muted}; font-size: 19px; overflow-wrap: break-word; }
.nrp-p1-time { font-family: '${MONO_FONT}', ui-monospace, monospace; font-weight: 500; font-size: 18px; color: ${muted}; white-space: nowrap; }
.nrp-p2 { display: grid; grid-template-columns: 42px minmax(0, 1fr) auto; column-gap: 10px; padding: 9px 0 8px; border-bottom: 1.5px solid #e4dcc6; }
.nrp-p2-num { padding-top: 6px; }
.nrp-p2-call { font-family: '${MONO_FONT}', ui-monospace, monospace; font-weight: 600; font-size: 27px; line-height: 1.1; color: ${ink}; overflow-wrap: break-word; }
.nrp-p2-meta { font-size: 18px; color: #3c3c36; line-height: 1.3; overflow-wrap: break-word; }
.nrp-p2-meta small { color: ${muted}; font-size: 16px; }
.nrp-p2-time { font-family: '${MONO_FONT}', ui-monospace, monospace; font-weight: 500; font-size: 16px; color: ${muted}; padding-top: 7px; white-space: nowrap; }
.nrp-ft { margin-top: auto; padding-top: 26px; display: flex; justify-content: space-between; align-items: baseline; gap: 20px; font-size: 19px; line-height: 1.4; color: ${muted}; }
.nrp-ft-provinces { overflow-wrap: break-word; }
.nrp-ft-item { white-space: nowrap; }
.nrp-ft b { font-weight: 600; color: ${ink}; }
.nrp-ft-thanks { white-space: nowrap; flex-shrink: 0; }
`
}
