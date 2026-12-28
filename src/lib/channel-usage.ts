/**
 * Builds the usage block of a communication channel (#210), shared by the detail sheet and the map popup.
 * A row whose data is missing is omitted. Values are plain text; HTML consumers must escape them.
 *
 * Frequencies and tones are stored from the repeater's point of view:
 * - txFrequency: the repeater transmits here, so the user listens.
 * - rxFrequency: the repeater receives here, so the user transmits.
 * - rxCtcssTone / rxDcs*: the repeater's input tone, i.e. the user's transmit (encode) tone.
 * - txCtcssTone / txDcs*: the repeater's output tone, i.e. the user's optional receive (decode) tone.
 * - offset: stored as rx - tx in kHz with a sign (e.g. "-600 kHz"), which is the user's radio shift.
 */

import { formatFrequency } from '@/lib/formatters'
import type { CommunicationChannel } from '@/types/communication-channel'

export interface UsageRow {
  label: string
  value: string
}

export interface UsageSection {
  heading?: string
  text?: string
  rows: UsageRow[]
}

export type TFunction = (key: string, named?: Record<string, unknown>) => string

const BASE = 'communicationChannels.usage'

const DMR_NETWORK_LABELS = new Map<string, string>([
  ['brandmeister', 'BrandMeister'],
  ['tgif', 'TGIF'],
  ['freedmr', 'FreeDMR'],
])

/** Parses a number from a number, a numeric string, or a string with a unit (e.g. "+600 kHz"). */
function parseNumber(v: unknown): number | undefined {
  if (v == null) return undefined
  const s = String(v).replace('−', '-').replace(/[^0-9.+-]/g, '')
  if (s === '') return undefined
  const n = Number(s)
  return Number.isFinite(n) ? n : undefined
}

function trimmed(v: unknown): string | undefined {
  if (v == null) return undefined
  const s = String(v).trim()
  return s === '' ? undefined : s
}

/** Frequency with its unit and at least 3 decimals, e.g. 145.7 -> "145.700 MHz". */
function mhz(v: unknown): string | undefined {
  const freq = formatFrequency(parseNumber(v))
  return freq ? `${freq} MHz` : undefined
}

/** CTCSS as "88.5 Hz", or DCS as "D023N" (polarity letter omitted when empty). */
function toneLabel(ctcss: unknown, dcsCode: unknown, dcsPolarity: unknown): string | undefined {
  const hz = parseNumber(ctcss)
  if (hz !== undefined) return `${hz.toFixed(1)} Hz`
  const code = trimmed(dcsCode)?.replace(/^D/i, '')
  if (!code) return undefined
  const polarity = trimmed(dcsPolarity)?.toUpperCase()
  return `D${code.padStart(3, '0')}${polarity === 'N' || polarity === 'I' ? polarity : ''}`
}

/** Radio shift from the stored offset ("+600 kHz" / "-600 kHz"), falling back to rx - tx. */
function shiftLabel(offset: unknown, rx: unknown, tx: unknown): string | undefined {
  const rxMhz = parseNumber(rx)
  const txMhz = parseNumber(tx)
  if (rxMhz === undefined || txMhz === undefined || Math.abs(rxMhz - txMhz) <= 1e-9) return undefined
  const khz = parseNumber(offset) ?? Math.round((rxMhz - txMhz) * 1000 * 10) / 10
  return `${khz < 0 ? '−' : '+'}${Math.abs(khz)} kHz`
}

function rows(t: TFunction, entries: [key: string, value: string | undefined][]): UsageRow[] {
  return entries.flatMap(([key, value]) => (value ? [{ label: t(`${BASE}.${key}`), value }] : []))
}

function repeaterSections(c: CommunicationChannel, t: TFunction): UsageSection[] {
  const mode = trimmed(c.repeaterMode) ?? ''
  const analog = mode === '' || mode === 'analog' || mode === 'mixed'
  const digital = mode === 'digital' || mode === 'mixed'

  let encodeTone: string | undefined
  let decodeTone: string | undefined
  if (analog) {
    const rxTone = toneLabel(c.rxCtcssTone, c.rxDcsCode, c.rxDcsPolarity)
    const txTone = toneLabel(c.txCtcssTone, c.txDcsCode, c.txDcsPolarity)
    // If only a tx tone is stored, it is the single repeater tone, so it is shown once as the encode tone.
    encodeTone = rxTone ?? txTone
    decodeTone = rxTone ? txTone : undefined
  }

  let colorCode: string | undefined
  let network: string | undefined
  let talkgroups: string | undefined
  if (digital) {
    const cc = parseNumber(c.dmrColorCode)
    colorCode = cc === undefined ? undefined : String(cc)
    const stored = trimmed(c.dmrNetwork)
    network = stored === 'other' ? t('common.other') : stored && (DMR_NETWORK_LABELS.get(stored) ?? stored)
    talkgroups = (c.talkgroups ?? [])
      .filter((tg) => tg.isStatic && parseNumber(tg.talkgroupId) !== undefined)
      .map((tg) => `${tg.talkgroupId} (TS${tg.timeslot})`)
      .join(', ')
  }

  const list = rows(t, [
    ['listen', mhz(c.txFrequency)],
    ['transmit', mhz(c.rxFrequency)],
    ['shift', shiftLabel(c.offset, c.rxFrequency, c.txFrequency)],
    ['encodeTone', encodeTone],
    ['decodeTone', decodeTone],
    ['colorCode', colorCode],
    ['network', network],
    ['talkgroup', talkgroups],
  ])
  return list.length ? [{ heading: t(`${BASE}.setupRadio`), rows: list }] : []
}

function aprsSections(c: CommunicationChannel, t: TFunction): UsageSection[] {
  const frequency = mhz(c.aprsFrequency)
  const sections: UsageSection[] = []
  if (c.aprsIsIgate) {
    sections.push({ text: t(`${BASE}.igate`), rows: rows(t, [['frequency', frequency]]) })
  }
  if (c.aprsIsDigipeater) {
    sections.push({
      text: t(`${BASE}.digipeater`),
      rows: rows(t, [
        ['frequency', c.aprsIsIgate ? undefined : frequency],
        ['aprsPath', trimmed(c.aprsPath)],
      ]),
    })
  }
  return sections
}

/** Empty for passive channels and when there is nothing to show. */
export function buildUsageBlock(channel: CommunicationChannel, t: TFunction): UsageSection[] {
  if (!channel.isActive) return []
  switch (channel.type) {
    case 'vhf_uhf_repeater':
      return repeaterSections(channel, t)
    case 'echolink': {
      const node = trimmed(channel.echolinkNode)
      return node ? [{ text: t(`${BASE}.echolink`, { node }), rows: [] }] : []
    }
    case 'aprs':
      return aprsSections(channel, t)
    default:
      return []
  }
}
