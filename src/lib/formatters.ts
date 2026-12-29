import { i18n } from '@/i18n'

export interface CallSignParts {
  prefix?: string
  callSign: string
  suffix?: string
}

const LOCALE_MAP: Record<string, string> = {
  tr: 'tr-TR',
  en: 'en-US'
}

export function toIntlLocale(locale: string): string {
  return LOCALE_MAP[locale] ?? locale
}

export function formatCallSign(parts: CallSignParts): string {
  const { prefix, callSign, suffix } = parts
  if (prefix) return `${prefix}/${callSign}`
  if (suffix) return `${callSign}/${suffix}`
  return callSign
}

/** Channel frequencies are stored in MHz with 4 decimals (12.5 kHz steps, e.g. 431.5625). */
const FREQUENCY_SCALE = 10_000

/** Channel frequency (MHz) from the API, which sends decimals as numbers or strings; empty -> undefined. */
export function parseFrequency(value: number | string | null | undefined): number | undefined {
  if (value == null || (typeof value === 'string' && value.trim() === '')) return undefined
  const num = Number(value)
  return Number.isFinite(num) ? num : undefined
}

/** Rounds a frequency (MHz) to the stored 4 decimals, removing floating point noise from arithmetic. */
export function roundFrequency(mhz: number): number {
  return Math.round(mhz * FREQUENCY_SCALE) / FREQUENCY_SCALE
}

/**
 * Frequency (MHz) for display and form fields: at least 3 decimals, a 4th only when it is non-zero.
 * 145.7 -> "145.700", 431.5625 -> "431.5625". Empty or invalid -> null.
 */
export function formatFrequency(value: number | string | null | undefined): string | null {
  const num = parseFrequency(value)
  if (num === undefined) return null
  const fixed = roundFrequency(num).toFixed(4)
  return fixed.endsWith('0') ? fixed.slice(0, -1) : fixed
}

/** Band key from TX frequency (MHz) for VHF/UHF repeater */
function getBandKeyFromTxFrequency(txFrequency?: number | null): 'bandVhf' | 'bandUhf' | 'band6m' | 'band23cm' | null {
  if (txFrequency == null) return null
  const freq = Number(txFrequency)
  if (freq >= 144 && freq <= 148) return 'bandVhf'
  if (freq >= 430 && freq <= 440) return 'bandUhf'
  if (freq >= 50 && freq <= 54) return 'band6m'
  if (freq >= 1240 && freq <= 1300) return 'band23cm'
  return null
}

/**
 * Display label for a net's communication channel (relay: band + TX freq, echolink: Echolink + node/name, aprs: APRS, simplex: Simpleks + freq).
 * Uses i18n; must be called when i18n is ready (e.g. inside app).
 */
export function formatCommunicationChannelLabel(channel: {
  isSimplexAdHoc?: boolean
  simplexFrequency?: string | null
  communicationChannel?: {
    type: string
    txFrequency?: number | null
    echolinkNode?: string | null
    echolinkName?: string | null
    stationCallSign?: string | null
  } | null
}): string {
  const t = (key: string, params?: Record<string, string>) =>
    params ? i18n.global.t(key, params) : i18n.global.t(key)

  if (channel.isSimplexAdHoc && channel.simplexFrequency?.trim()) {
    return t('communicationChannels.channelLabelSimplex', {
      frequency: formatFrequency(channel.simplexFrequency) ?? channel.simplexFrequency.trim()
    })
  }
  const ch = channel.communicationChannel
  if (!ch) return ''
  switch (ch.type) {
    case 'vhf_uhf_repeater': {
      const bandKey = getBandKeyFromTxFrequency(ch.txFrequency)
      const band = bandKey ? t(`communicationChannels.${bandKey}`) : null
      const txFreq = formatFrequency(ch.txFrequency)
      if (band && txFreq) return t('communicationChannels.channelLabelRepeater', { frequency: txFreq, band })
      if (txFreq) return t('communicationChannels.channelLabelRepeaterFreqOnly', { frequency: txFreq })
      if (band) return t('communicationChannels.channelLabelRepeaterBandOnly', { band })
      return t('communicationChannels.channelLabelVhfUhf')
    }
    case 'echolink': {
      const name = ch.echolinkName?.trim()
      const node = ch.echolinkNode?.trim()
      const display = name || node || ''
      return display
        ? t('communicationChannels.channelLabelEcholink', { display })
        : t('communicationChannels.channelLabelEcholinkOnly')
    }
    case 'aprs':
      return ch.stationCallSign || t('communicationChannels.types.aprs')
    default:
      return ch.type || ''
  }
}
