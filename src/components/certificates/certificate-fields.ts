// Stub: owned by UI-1.
export type CertificateFieldKey = string
export type CertificateContext = 'net' | 'contest' | 'contest-threshold'
export type CertificateValues = Record<string, string>

export function getCertificateSampleValues(
  _t: (key: string) => string,
  _opts: { branchName?: string; branchCallSign?: string; long?: boolean },
): CertificateValues {
  return {}
}

export function getCertificateContextValues(
  _t: (key: string) => string,
  _context: CertificateContext,
  known?: CertificateValues,
): CertificateValues {
  return { ...known }
}
