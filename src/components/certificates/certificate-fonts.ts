import type { CertificateFontKey } from './certificate-template-defaults'

/** The fonts a template element can use, in menu order. The files are in `assets/fonts/certificate-fonts.css`. */
export const CERTIFICATE_FONTS: readonly { key: CertificateFontKey; label: string; family: string; hasBold: boolean }[] = [
  { key: 'noto-sans', label: 'Noto Sans', family: 'Cert Noto Sans', hasBold: true },
  { key: 'noto-serif', label: 'Noto Serif', family: 'Cert Noto Serif', hasBold: true },
  { key: 'montserrat', label: 'Montserrat', family: 'Cert Montserrat', hasBold: true },
  { key: 'merriweather', label: 'Merriweather', family: 'Cert Merriweather', hasBold: true },
  { key: 'playfair-display', label: 'Playfair Display', family: 'Cert Playfair Display', hasBold: true },
  { key: 'great-vibes', label: 'Great Vibes', family: 'Cert Great Vibes', hasBold: false },
  { key: 'dancing-script', label: 'Dancing Script', family: 'Cert Dancing Script', hasBold: true },
]

const GENERIC_FAMILY: Record<CertificateFontKey, string> = {
  'noto-sans': 'sans-serif',
  'noto-serif': 'serif',
  montserrat: 'sans-serif',
  merriweather: 'serif',
  'playfair-display': 'serif',
  'great-vibes': 'cursive',
  'dancing-script': 'cursive',
}

function findFont(key?: CertificateFontKey) {
  return CERTIFICATE_FONTS.find((font) => font.key === key) ?? CERTIFICATE_FONTS[0]!
}

/** CSS `font-family` value of a template font; Noto Sans when missing. */
export function certificateFontFamily(key?: CertificateFontKey): string {
  const font = findFont(key)
  return `"${font.family}", ${GENERIC_FAMILY[font.key]}`
}

/** Resolves when the faces those elements draw with are loaded (all faces without an argument). Never rejects. */
export async function loadCertificateFonts(
  elements?: { fontFamily?: CertificateFontKey; bold?: boolean }[],
): Promise<void> {
  const faces = elements
    ? elements.map((el) => {
        const font = findFont(el.fontFamily)
        return `${el.bold && font.hasBold ? 700 : 400} 16px "${font.family}"`
      })
    : CERTIFICATE_FONTS.flatMap((font) =>
        (font.hasBold ? [400, 700] : [400]).map((weight) => `${weight} 16px "${font.family}"`),
      )
  await Promise.allSettled([...new Set(faces)].map((face) => document.fonts.load(face)))
}
