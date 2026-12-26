export type CertificateFontKey =
  | 'noto-sans' | 'noto-serif' | 'montserrat' | 'merriweather' | 'playfair-display' | 'great-vibes' | 'dancing-script'

export const CERTIFICATE_FONTS: readonly { key: CertificateFontKey; label: string; family: string; hasBold: boolean }[] = [
  { key: 'noto-sans', label: 'Noto Sans', family: '"Noto Sans", sans-serif', hasBold: true },
  { key: 'noto-serif', label: 'Noto Serif', family: 'serif', hasBold: true },
  { key: 'montserrat', label: 'Montserrat', family: 'sans-serif', hasBold: true },
  { key: 'merriweather', label: 'Merriweather', family: 'serif', hasBold: true },
  { key: 'playfair-display', label: 'Playfair Display', family: 'serif', hasBold: true },
  { key: 'great-vibes', label: 'Great Vibes', family: 'cursive', hasBold: false },
  { key: 'dancing-script', label: 'Dancing Script', family: 'cursive', hasBold: true },
]

export function certificateFontFamily(key?: CertificateFontKey): string {
  return (CERTIFICATE_FONTS.find((font) => font.key === key) ?? CERTIFICATE_FONTS[0]!).family
}

export function loadCertificateFonts(_elements?: { fontFamily?: CertificateFontKey; bold?: boolean }[]): Promise<void> {
  return Promise.resolve()
}
