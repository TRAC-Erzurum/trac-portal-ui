import { i18n } from '@/i18n'
import { toIntlLocale } from '@/lib/formatters'

/** Values a template field can show. */
export type CertificateFieldKey = string
/** Where a template is used. Threshold awards have no rank. */
export type CertificateContext = 'net' | 'contest' | 'contest-threshold'
export type CertificateValues = Record<string, string>

export const SHARED_FIELD_KEYS: readonly CertificateFieldKey[] = [
  'operator_callsign',
  'operator_name',
  'operator_country',
  'operator_city',
  'operator_district',
  'event_name',
  'event_date',
  'branch_name',
  'branch_callsign',
  'certificate_serial',
  'issue_date',
]

export const NET_FIELD_KEYS: readonly CertificateFieldKey[] = [
  'net_name',
  'net_date',
  'net_operator_callsign',
  'net_operator_name',
  'participant_number',
]

export const CONTEST_FIELD_KEYS: readonly CertificateFieldKey[] = [
  'contest_name',
  'contest_period',
  'award_rank',
  'award_score',
  'award_type',
]

export const PLACEHOLDER_KEYS: readonly CertificateFieldKey[] = [
  ...SHARED_FIELD_KEYS,
  ...NET_FIELD_KEYS,
  ...CONTEST_FIELD_KEYS,
]

export function isFieldAvailable(key: string, context: CertificateContext): boolean {
  if (context === 'net') return !CONTEST_FIELD_KEYS.includes(key)
  if (context === 'contest-threshold' && key === 'award_rank') return false
  return !NET_FIELD_KEYS.includes(key)
}

/** Example values for previews; `long` uses long names to check how texts shrink. */
export function getCertificateSampleValues(
  t: (key: string) => string,
  opts: { branchName?: string; branchCallSign?: string; long?: boolean },
): CertificateValues {
  const now = new Date()
  const today = new Intl.DateTimeFormat(toIntlLocale(i18n.global.locale.value), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(now)
  const long = !!opts.long
  const operatorName = long
    ? 'Mehmet Ali Karaosmanoğlu Büyükşehirli'
    : t('certificates.templateDetail.sampleOperatorName')
  const netName = t(long ? 'certificates.sampleLong.netName' : 'certificates.templateDetail.sampleNetName')
  const contestName = t(long ? 'certificates.sampleLong.contestName' : 'certificates.templateDetail.sampleContestName')

  return {
    operator_callsign: long ? 'TA0XXXX/P' : 'TA0XXX',
    operator_name: operatorName,
    operator_country: 'Türkiye',
    operator_city: long ? 'Kahramanmaraş' : 'Erzurum',
    operator_district: long ? 'Onikişubat' : 'Yakutiye',
    event_name: netName,
    event_date: today,
    net_name: netName,
    net_date: today,
    net_operator_callsign: 'TA0YYY',
    net_operator_name: operatorName,
    branch_name: opts.branchName ?? '',
    branch_callsign: opts.branchCallSign ?? '',
    certificate_serial: 'TRAC-000001',
    participant_number: long ? '1000' : '1',
    issue_date: today,
    contest_name: contestName,
    contest_period: String(now.getFullYear()),
    award_rank: '1',
    award_score: long ? '100000' : '100',
    award_type: t(long ? 'certificates.sampleLong.awardType' : 'certificates.templateDetail.sampleAwardType'),
  }
}

/** Field labels for the fields a context fills, empty for the others; `known` values replace labels. */
export function getCertificateContextValues(
  t: (key: string) => string,
  context: CertificateContext,
  known?: CertificateValues,
): CertificateValues {
  const values: CertificateValues = {}
  for (const key of PLACEHOLDER_KEYS) {
    values[key] = isFieldAvailable(key, context) ? (known?.[key] || t(`certificates.placeholders.${key}`)) : ''
  }
  return values
}
