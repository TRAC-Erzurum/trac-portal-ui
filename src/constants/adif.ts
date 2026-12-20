// ADIF 3.1.4 band values used by the logbook UI, with their MHz ranges.
// Mirrors the API's ADIF_BANDS (trac-portal-api src/logbook/constants/adif-bands.ts).
// The API remains the authority for validation; these lists only shape the UI.

export interface AdifBand {
  /** ADIF band value, lower-case (e.g. '2m', '70cm'). */
  value: string
  lowerMhz: number | null
  upperMhz: number | null
}

export const ADIF_BANDS: AdifBand[] = [
  { value: '2190m', lowerMhz: 0.1357, upperMhz: 0.1378 },
  { value: '630m', lowerMhz: 0.472, upperMhz: 0.479 },
  { value: '560m', lowerMhz: 0.501, upperMhz: 0.504 },
  { value: '160m', lowerMhz: 1.8, upperMhz: 2.0 },
  { value: '80m', lowerMhz: 3.5, upperMhz: 4.0 },
  { value: '60m', lowerMhz: 5.102, upperMhz: 5.4065 },
  { value: '40m', lowerMhz: 7.0, upperMhz: 7.3 },
  { value: '30m', lowerMhz: 10.1, upperMhz: 10.15 },
  { value: '20m', lowerMhz: 14.0, upperMhz: 14.35 },
  { value: '17m', lowerMhz: 18.068, upperMhz: 18.168 },
  { value: '15m', lowerMhz: 21.0, upperMhz: 21.45 },
  { value: '12m', lowerMhz: 24.89, upperMhz: 24.99 },
  { value: '10m', lowerMhz: 28.0, upperMhz: 29.7 },
  { value: '8m', lowerMhz: 40, upperMhz: 45 },
  { value: '6m', lowerMhz: 50, upperMhz: 54 },
  { value: '5m', lowerMhz: 54.000001, upperMhz: 69.9 },
  { value: '4m', lowerMhz: 70, upperMhz: 71 },
  { value: '2m', lowerMhz: 144, upperMhz: 148 },
  { value: '1.25m', lowerMhz: 222, upperMhz: 225 },
  { value: '70cm', lowerMhz: 420, upperMhz: 450 },
  { value: '33cm', lowerMhz: 902, upperMhz: 928 },
  { value: '23cm', lowerMhz: 1240, upperMhz: 1300 },
  { value: '13cm', lowerMhz: 2300, upperMhz: 2450 },
  { value: '9cm', lowerMhz: 3300, upperMhz: 3500 },
  { value: '6cm', lowerMhz: 5650, upperMhz: 5925 },
  { value: '3cm', lowerMhz: 10000, upperMhz: 10500 },
  { value: '1.25cm', lowerMhz: 24000, upperMhz: 24250 },
  { value: '6mm', lowerMhz: 47000, upperMhz: 47200 },
  { value: '4mm', lowerMhz: 75500, upperMhz: 81000 },
  { value: '2.5mm', lowerMhz: 119980, upperMhz: 120020 },
  { value: '2mm', lowerMhz: 134000, upperMhz: 149000 },
  { value: '1mm', lowerMhz: 241000, upperMhz: 250000 },
]

/** Derive the ADIF band key from a frequency in MHz, or null. */
export function bandFromFrequency(mhz: number | null | undefined): string | null {
  if (mhz == null) return null
  const f = Number(mhz)
  if (!Number.isFinite(f)) return null
  const band = ADIF_BANDS.find(
    (b) => b.lowerMhz != null && b.upperMhz != null && f >= b.lowerMhz && f <= b.upperMhz,
  )
  return band?.value ?? null
}

/** Sentinel for the "Diğer ADIF modu" mode option. */
export const LOGBOOK_MODE_OTHER = '__other__'

export interface LogbookModeOption {
  /** ADIF mode value sent to the API (the mode group). */
  value: string
  /** Literal display label; null means "use labelKey". */
  label: string | null
  /** i18n key used when `label` is null. */
  labelKey?: string
  /** Fixed submode sent alongside the mode (FT4 -> MFSK/FT4, PSK31 -> PSK/PSK31). */
  fixedSubmode?: string
}

export const LOGBOOK_MODE_OPTIONS: LogbookModeOption[] = [
  { value: 'SSB', label: 'SSB' },
  { value: 'FM', label: 'FM' },
  { value: 'AM', label: 'AM' },
  { value: 'CW', label: 'CW' },
  { value: 'DIGITALVOICE', label: null, labelKey: 'logbook.modeDigitalVoice' },
  { value: 'FT8', label: 'FT8' },
  { value: 'MFSK', label: 'FT4', fixedSubmode: 'FT4' },
  { value: 'RTTY', label: 'RTTY' },
  { value: 'PSK', label: 'PSK31', fixedSubmode: 'PSK31' },
  { value: LOGBOOK_MODE_OTHER, label: null, labelKey: 'logbook.modeOther' },
]

/** Submodes offered (and required) for the DIGITALVOICE mode. */
export const DIGITALVOICE_SUBMODES = ['DMR', 'DSTAR', 'C4FM', 'M17', 'FREEDV']
