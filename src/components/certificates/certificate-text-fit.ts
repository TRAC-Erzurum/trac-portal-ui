import { certificateFontFamily, CERTIFICATE_FONTS } from './certificate-fonts'
import {
  REFERENCE_HEIGHT,
  type CertificateFontKey,
  type CertificateTemplateElement,
} from './certificate-template-defaults'

// Layout of one template text. It mirrors the API's PDF renderer; change both together.

/** Size at which a one-line text fits its box. `textWidth` is the width at `size`. Never larger than `size`. */
export function fitFontSize(size: number, textWidth: number, boxWidth: number): number {
  if (boxWidth <= 0 || textWidth <= boxWidth) return size
  return (size * boxWidth) / textWidth
}

// Widths are read at one large size and scaled, so small sizes are not rounded by the browser.
const MEASURE_SIZE = 200
let measureNode: HTMLSpanElement | null = null

function getMeasureNode(): HTMLSpanElement {
  if (measureNode?.isConnected) return measureNode
  measureNode = document.createElement('span')
  measureNode.setAttribute('aria-hidden', 'true')
  measureNode.style.cssText =
    'position:absolute;left:-99999px;top:0;visibility:hidden;white-space:pre;letter-spacing:normal;word-spacing:normal;' +
    `font-kerning:none;font-synthesis:none;text-rendering:geometricPrecision;font-size:${MEASURE_SIZE}px`
  document.body.appendChild(measureNode)
  return measureNode
}

/** Width of `text` at `size`, without kerning. Correct once `loadCertificateFonts` has resolved. */
export function measureCertificateText(text: string, font: CertificateFontKey, bold: boolean, size: number): number {
  if (!text) return 0
  const node = getMeasureNode()
  const hasBold = CERTIFICATE_FONTS.find((item) => item.key === font)?.hasBold ?? true
  node.style.fontFamily = certificateFontFamily(font)
  node.style.fontWeight = bold && hasBold ? '700' : '400'
  node.textContent = text
  return (node.getBoundingClientRect().width * size) / MEASURE_SIZE
}

/** Position and drawn size of an element's text, in image pixels. */
export function layoutCertificateText(
  el: CertificateTemplateElement,
  text: string,
  imageWidth: number,
  imageHeight: number,
): { x: number; baselineY: number; fontSize: number; width: number } {
  const boxX = (el.x / 100) * imageWidth
  const boxY = (el.y / 100) * imageHeight
  const boxWidth = (el.boxWidth / 100) * imageWidth
  const boxHeight = (el.boxHeight / 100) * imageHeight

  const setSize = (el.fontSize || 12) * (imageHeight / REFERENCE_HEIGHT)
  const setWidth = measureCertificateText(text, el.fontFamily, el.bold, setSize)
  const fontSize = fitFontSize(setSize, setWidth, boxWidth)
  const width = (setWidth * fontSize) / setSize

  const alignedX =
    el.textAlign === 'center'
      ? boxX + (boxWidth - width) / 2
      : el.textAlign === 'right'
        ? boxX + boxWidth - width
        : boxX

  return { x: Math.max(boxX, alignedX), baselineY: boxY + Math.min(fontSize, boxHeight), fontSize, width }
}
