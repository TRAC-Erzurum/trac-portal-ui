import type { CertificateTemplateElement } from '@/components/certificates/certificate-template-defaults'

/** Template element with an id that lives only in the editor (selection and undo). */
export type EditorElement = CertificateTemplateElement & { uid: number }

/** Position and size, in % of the background image. */
export interface Box {
  x: number
  y: number
  boxWidth: number
  boxHeight: number
}

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'

export const isSerialElement = (el: CertificateTemplateElement) =>
  el.type === 'placeholder' && el.placeholderKey === 'certificate_serial'
