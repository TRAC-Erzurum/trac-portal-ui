export type CertificateFieldKey = string
export type CertificateContext = 'net' | 'contest' | 'contest-threshold'
export type CertificateValues = Record<string, string>

export const SHARED_FIELD_KEYS: readonly CertificateFieldKey[] = [
  'operator_callsign', 'operator_name', 'operator_country', 'operator_city', 'operator_district',
  'event_name', 'event_date', 'branch_name', 'branch_callsign', 'certificate_serial', 'issue_date',
]
export const NET_FIELD_KEYS: readonly CertificateFieldKey[] = [
  'net_name', 'net_date', 'net_operator_callsign', 'net_operator_name', 'participant_number',
]
export const CONTEST_FIELD_KEYS: readonly CertificateFieldKey[] = [
  'contest_name', 'contest_period', 'award_rank', 'award_score', 'award_type',
]
export const PLACEHOLDER_KEYS: readonly CertificateFieldKey[] = [
  ...SHARED_FIELD_KEYS, ...NET_FIELD_KEYS, ...CONTEST_FIELD_KEYS,
]

export function isFieldAvailable(_key: string, _context: CertificateContext): boolean {
  return true
}

export function getCertificateSampleValues(
  t: (key: string) => string,
  _opts: { branchName?: string; branchCallSign?: string; long?: boolean },
): CertificateValues {
  return Object.fromEntries(PLACEHOLDER_KEYS.map((key) => [key, t(`certificates.placeholders.${key}`)]))
}

export function getCertificateContextValues(
  t: (key: string) => string,
  _context: CertificateContext,
  known?: CertificateValues,
): CertificateValues {
  return { ...getCertificateSampleValues(t, {}), ...known }
}
