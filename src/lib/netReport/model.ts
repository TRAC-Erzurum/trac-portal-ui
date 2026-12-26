import turkey from '@/data/turkey.json'
import { formatCommunicationChannelLabel } from '@/lib/formatters'
import { normalizeTurkishText } from '@/lib/turkish-search'

export interface NetReportAttendeeInput {
  id: string
  callSign: string
  name?: string | null
  country?: string | null
  city?: string | null
  district?: string | null
  readability?: number | null
  signalStrength?: number | null
  createdAt: string
}

export interface NetReportChannelInput {
  id: string
  isSimplexAdHoc?: boolean
  simplexFrequency?: string
  communicationChannel?: {
    id: string
    name?: string
    type: string
    txFrequency?: number | null
    rxFrequency?: number | null
    echolinkNode?: string | null
    echolinkName?: string | null
  }
}

export interface NetReportNetInput {
  id?: string
  name: string
  startedAt?: string | null
  endedAt?: string | null
  createdAt?: string | null
  operator?: { callSign?: string | null; fullName?: string | null }
  operatorCallSign?: string | null
  callSign?: string | null
  branch?: { name?: string | null }
  branchName?: string | null
  branchCallSign?: string | { callSign?: string | null } | null
  communicationChannels?: NetReportChannelInput[]
}

export interface NetReportFormatters {
  dateLine(value: string): string
  time(value: string): string
}

export interface NetReportLabels {
  other: string
  unspecified: string
  otherDistricts: string
  noDistrict: string
}

export interface NetReportAttendee {
  id: string
  callSign: string
  name: string
  province: string | null
  district: string | null
  qth: string
  joinTime: string
  readabilitySignal: string
  createdAt: string
}

export interface NetReportProvinceCount {
  name: string
  count: number
}

export interface NetReportProvinceRow extends NetReportProvinceCount {
  kind: 'province' | 'other' | 'unspecified'
}

export interface NetReportDistrictSegment {
  name: string
  count: number
  color: string
}

export interface NetReportJoinBin {
  index: number
  count: number
  ratio: number
}

export interface NetReportModel {
  header: {
    branchLine: string
    netName: string
    dateLine: string
    timeRange: string
    channelLabels: string[]
    operatorCallSign: string
  }
  attendees: NetReportAttendee[]
  provinceCounts: NetReportProvinceCount[]
  provinceRows: NetReportProvinceRow[]
  provinceCount: number
  districtCount: number
  otherCount: number
  unspecifiedCount: number
  topProvinceDistricts: { province: string; segments: NetReportDistrictSegment[]; hidden: boolean }
  joinFlow: {
    hidden: boolean
    useBars: boolean
    bins: NetReportJoinBin[]
    axisLabels: string[]
    start: number | null
    end: number | null
  }
}

const PROVINCES = (turkey as { cities: string[] }).cities
const PROVINCE_BY_KEY = new Map(PROVINCES.map((province) => [key(province), province]))
const DISTRICT_COLORS = ['#34472e', '#5b6e4c', '#8a9a7c', '#b9c2a8', '#cfc6a8']
const OTHER = 'Diğer'
const UNSPECIFIED = 'Belirtilmemiş'

function key(value: string): string {
  return normalizeTurkishText(value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr'))
}

function titleCase(value: string | null | undefined): string {
  if (!value?.trim()) return ''
  return value.trim().toLocaleLowerCase('tr').replace(/(^|[\s.\-'’])([\p{L}])/gu, (_match, prefix: string, letter: string) => `${prefix}${letter.toLocaleUpperCase('tr')}`)
}

function resolveLocation(attendee: NetReportAttendeeInput, labels: NetReportLabels): { province: string | null; district: string | null; qth: string } {
  const city = attendee.city?.trim().replace(/\s+/g, ' ') ?? ''
  const district = attendee.district?.trim().replace(/\s+/g, ' ') ?? ''
  const countryKey = attendee.country ? key(attendee.country) : ''
  if (countryKey && countryKey !== 'turkiye' && countryKey !== 'turkey') return { province: null, district: null, qth: displayOther(district, city) || labels.other }

  const cityProvince = PROVINCE_BY_KEY.get(key(city))
  const districtProvince = PROVINCE_BY_KEY.get(key(district))
  if (cityProvince) {
    const normalizedDistrict = titleCase(district) || null
    return { province: cityProvince, district: normalizedDistrict, qth: normalizedDistrict ? `${normalizedDistrict} · ${cityProvince}` : cityProvince }
  }
  if (districtProvince) {
    const normalizedDistrict = titleCase(city) || null
    return { province: districtProvince, district: normalizedDistrict, qth: normalizedDistrict ? `${normalizedDistrict} · ${districtProvince}` : districtProvince }
  }
  if (!city && !district) return { province: null, district: null, qth: labels.unspecified }
  return { province: null, district: null, qth: displayOther(district, city) || labels.other }
}

function displayOther(district: string, city: string): string {
  const parts = [district, city].filter(Boolean).map(titleCase)
  return parts.join(' · ') || OTHER
}

function timeValue(value?: string | null): number | null {
  if (!value) return null
  const timestamp = new Date(value).getTime()
  return Number.isFinite(timestamp) ? timestamp : null
}

function timeAt(timestamp: number, formatter: NetReportFormatters['time']): string {
  return formatter(new Date(timestamp).toISOString())
}

/** Build the shared, display-ready report data used by the PDF and PNG layouts. */
export function computeNetReportModel(
  net: NetReportNetInput,
  attendees: readonly NetReportAttendeeInput[],
  formatters: NetReportFormatters,
  locale = 'tr',
  labels: NetReportLabels = { other: OTHER, unspecified: UNSPECIFIED, otherDistricts: 'Diğer ilçeler', noDistrict: 'İlçe yok' },
): NetReportModel {
  const callSign = net.callSign || (typeof net.branchCallSign === 'string' ? net.branchCallSign : net.branchCallSign?.callSign) || ''
  const branch = net.branchName || net.branch?.name || ''
  const branchLine = [callSign, branch].filter(Boolean).join(' · ').toLocaleUpperCase(locale)
  const start = timeValue(net.startedAt)
  const end = timeValue(net.endedAt)
  const timeRange = start == null ? '' : `${timeAt(start, formatters.time)}${end == null ? '' : ` – ${timeAt(end, formatters.time)}`}`
  const rawChannels = net.communicationChannels ?? []
  const channelLabels = rawChannels.map((channel) => formatCommunicationChannelLabel(channel)).filter(Boolean)
  const operatorCallSign = net.operatorCallSign || net.operator?.callSign || ''

  const normalizedAttendees = attendees.map((attendee): NetReportAttendee => {
    const location = resolveLocation(attendee, labels)
    const readability = attendee.readability
    const signal = attendee.signalStrength
    return {
      id: attendee.id,
      callSign: attendee.callSign,
      name: titleCase(attendee.name) || '-',
      province: location.province,
      district: location.district,
      qth: location.qth,
      joinTime: timeValue(attendee.createdAt) == null ? '' : formatters.time(attendee.createdAt),
      readabilitySignal: readability == null && signal == null ? '' : `${readability ?? '-'}/${signal ?? '-'}`,
      createdAt: attendee.createdAt,
    }
  })

  const provinceTotals = new Map<string, number>()
  const districtTotals = new Map<string, Map<string, number>>()
  let otherCount = 0
  let unspecifiedCount = 0
  for (let index = 0; index < attendees.length; index++) {
    const source = attendees[index]!
    const normalized = normalizedAttendees[index]!
    if (!normalized.province) {
      if (normalized.qth === labels.unspecified) unspecifiedCount++
      else otherCount++
      continue
    }
    provinceTotals.set(normalized.province, (provinceTotals.get(normalized.province) ?? 0) + 1)
    if (normalized.district) {
      const districts = districtTotals.get(normalized.province) ?? new Map<string, number>()
      districts.set(key(normalized.district), (districts.get(key(normalized.district)) ?? 0) + 1)
      districtTotals.set(normalized.province, districts)
    }
    void source
  }
  const provinceCounts = [...provinceTotals].map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'tr'))
  const topProvince = provinceCounts[0]?.name ?? ''
  const topDistrictMap = districtTotals.get(topProvince) ?? new Map<string, number>()
  const districtNames = new Map<string, string>()
  for (const attendee of normalizedAttendees) {
    if (attendee.province === topProvince && attendee.district) districtNames.set(key(attendee.district), attendee.district)
  }
  const sortedDistricts = [...topDistrictMap].map(([districtKey, count]) => ({ name: districtNames.get(districtKey) ?? districtKey, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'tr'))
  const noDistrictCount = provinceTotals.has(topProvince) ? (provinceTotals.get(topProvince) ?? 0) - sortedDistricts.reduce((sum, entry) => sum + entry.count, 0) : 0
  const hasMoreDistricts = sortedDistricts.length > (noDistrictCount > 0 ? 3 : 4)
  const retainedDistricts = hasMoreDistricts ? (noDistrictCount > 0 ? 3 : 4) : sortedDistricts.length
  const segments = [
    ...sortedDistricts.slice(0, retainedDistricts),
    ...(hasMoreDistricts ? [{ name: labels.otherDistricts, count: sortedDistricts.slice(retainedDistricts).reduce((sum, entry) => sum + entry.count, 0) }] : []),
  ]
  if (noDistrictCount > 0) segments.push({ name: labels.noDistrict, count: noDistrictCount })
  segments.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'tr'))
  const topProvinceDistricts = {
    province: topProvince,
    segments: segments.map((segment, index) => ({ ...segment, color: DISTRICT_COLORS[Math.min(index, DISTRICT_COLORS.length - 1)]! })),
    hidden: segments.length < 2,
  }

  const flowStart = start
  const eligible = attendees.map((attendee) => timeValue(attendee.createdAt)).filter((time): time is number => time != null && start != null && time >= start && (end == null || time <= end))
  const flowEnd = end ?? (eligible.length ? Math.max(...eligible) : null)
  const duration = flowStart != null && flowEnd != null ? flowEnd - flowStart : 0
  const joinFlowHidden = flowStart == null || duration <= 0 || eligible.length === 0
  const binCount = joinFlowHidden ? 0 : Math.min(30, Math.max(1, Math.ceil(eligible.length / 3)))
  const binValues = Array.from({ length: binCount }, () => 0)
  if (duration > 0) {
    for (const timestamp of eligible) {
      const index = Math.min(binCount - 1, Math.floor(((timestamp - flowStart!) / duration) * binCount))
      binValues[index] = (binValues[index] ?? 0) + 1
    }
  }
  const useBars = Math.max(0, ...binValues) > 6
  const axisLabels = !joinFlowHidden
    ? Array.from({ length: 5 }, (_, index) => timeAt(flowStart! + duration * index / 4, formatters.time))
    : []

  return {
    header: {
      branchLine,
      netName: net.name,
      dateLine: net.startedAt ? formatters.dateLine(net.startedAt) : '',
      timeRange,
      channelLabels,
      operatorCallSign,
    },
    attendees: normalizedAttendees,
    provinceCounts,
    provinceRows: [
      ...provinceCounts.map((entry): NetReportProvinceRow => ({ ...entry, kind: 'province' })),
      ...(otherCount ? [{ name: labels.other, count: otherCount, kind: 'other' as const }] : []),
      ...(unspecifiedCount ? [{ name: labels.unspecified, count: unspecifiedCount, kind: 'unspecified' as const }] : []),
    ],
    provinceCount: provinceCounts.length,
    districtCount: new Set(normalizedAttendees.filter((attendee) => attendee.province && attendee.district).map((attendee) => `${key(attendee.province!)}|${key(attendee.district!)}`)).size,
    otherCount,
    unspecifiedCount,
    topProvinceDistricts,
    joinFlow: {
      hidden: joinFlowHidden,
      useBars,
      bins: binValues.map((count, index) => ({ index, count, ratio: Math.max(...binValues, 1) ? count / Math.max(...binValues, 1) : 0 })),
      axisLabels,
      start: flowStart,
      end: flowEnd,
    },
  }
}
