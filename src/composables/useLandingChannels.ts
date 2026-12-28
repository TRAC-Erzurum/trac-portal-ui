/**
 * Channel data of the landing page radio and channel list (root issue #189, D115-D118, D128).
 * The page is public: only the fields D108 allows are read from a channel. Free text fields
 * (names, descriptions, locations) can carry call signs and must never reach the view.
 */
import { computed, inject, provide, ref, shallowRef, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { api } from '@/lib/api'
import { formatFrequency, parseFrequency } from '@/lib/formatters'
import type { CommunicationChannel, CommunicationChannelListResponse } from '@/types/communication-channel'

export type LandingChannelState = 'loading' | 'empty' | 'error' | 'ready'
export type LandingChannelKind = 'repeater' | 'echolink' | 'aprs'

export interface LandingPair {
  label: string
  value: string
  /** Untranslated Latin label: uppercased with English rules, not Turkish (`SHIFT`, not `SHİFT`). */
  latin: boolean
}

export interface LandingChannelView {
  id: string | number
  kind: LandingChannelKind
  isDmr: boolean
  name: string
  /** Type part of `name` (`EchoLink`, `APRS` or a translated repeater type). */
  typeName: string
  /** `typeName` is an untranslated Latin literal. */
  typeLatin: boolean
  place: string | null
  tx: number | null
  rx: number | null
  txText: string
  rxText: string
  shiftText: string | null
  tone: string | null
  colorCode: number | null
  annunciators: { mem: boolean; fm: boolean; dmr: boolean; shift: boolean; tone: boolean }
  pairs: LandingPair[]
  latitude: number | null
  longitude: number | null
  meterBase: number
}

export interface LandingChannelsContext {
  state: Ref<LandingChannelState>
  channels: ComputedRef<LandingChannelView[]>
  repeaterKeys: ComputedRef<(LandingChannelView | null)[]>
  stations: ComputedRef<LandingChannelView[]>
  selectedIndex: Ref<number>
  selected: ComputedRef<LandingChannelView | null>
  select(id: string | number): void
  step(delta: number): void
  lastInteractionAt: Ref<number>
  markInteraction(): void
}

type Translate = (key: string) => string

const KEY_COUNT = 8
const STATION_COUNT = 8
const PAIR_COUNT = 4
const EMPTY_FREQUENCY = '---.---'

const APRS_PATH = /^\s*(WIDE|TRACE)\d-\d(\s*,\s*(WIDE|TRACE)\d-\d)*\s*$/i

const KINDS: Record<CommunicationChannel['type'], LandingChannelKind> = {
  vhf_uhf_repeater: 'repeater',
  echolink: 'echolink',
  aprs: 'aprs',
}

const DMR_NETWORKS: Record<string, string> = {
  brandmeister: 'BrandMeister',
  tgif: 'TGIF',
  freedmr: 'FreeDMR',
}

/** Same format as `formatTone` in ChannelDetailSheet.vue. */
function formatTone(ctcss?: number | null, dcsCode?: string | null, dcsPolarity?: string | null): string | null {
  if (ctcss != null) return `${Number(ctcss)} Hz`
  const code = dcsCode?.trim()
  if (!code) return null
  const polarity = dcsPolarity?.trim()?.toUpperCase()
  return `D${code}${polarity === 'N' || polarity === 'I' ? polarity : ''}`
}

/** Signed shift in MHz. The stored offset is in kHz; without it the RX/TX difference is used. */
function formatShift(offset: string | undefined, tx: number | null, rx: number | null): string | null {
  const khz = Number.parseFloat(offset ?? '')
  const mhz = Number.isFinite(khz) ? khz / 1000 : tx != null && rx != null ? rx - tx : 0
  const amount = Math.abs(mhz).toFixed(3)
  if (Number(amount) === 0) return null
  return `${mhz < 0 ? '\u2212' : '+'}${amount} MHz`
}

function typeNameKey(channel: CommunicationChannel, tx: number | null): string {
  if (channel.repeaterMode === 'digital') return 'landing.radio.typeDmr'
  if (tx != null && tx >= 144 && tx <= 148) return 'landing.radio.typeVhf'
  if (tx != null && tx >= 430 && tx <= 440) return 'landing.radio.typeUhf'
  return 'landing.radio.typeRepeater'
}

function lcdPairs(
  channel: CommunicationChannel,
  shiftText: string | null,
  tone: string | null,
  t: Translate,
): LandingPair[] {
  const pairs: LandingPair[] = []
  // `latin` marks the untranslated literal labels; translated labels are Turkish.
  const add = (label: string, value: string | null | undefined, latin = false) => {
    if (value) pairs.push({ label, value, latin })
  }
  const yesNo = (value: boolean) => t(value ? 'landing.radio.yes' : 'landing.radio.no')

  if (channel.type === 'echolink') {
    const node = channel.echolinkNode?.trim()
    add('Node', node && /^\d+$/.test(node) ? node : null, true)
    add(t('landing.radio.tone'), tone)
    add(t('landing.radio.status'), t('landing.radio.active'))
  } else if (channel.type === 'aprs') {
    if (channel.aprsIsDigipeater) {
      const type = channel.aprsDigipeaterType
      add('Digipeater', type === 'wide' ? 'Wide' : type === 'fill_in' ? 'Fill-in' : yesNo(true), true)
    }
    const path = channel.aprsPath
    add(t('landing.radio.path'), path && APRS_PATH.test(path) ? path.trim() : null)
    if (channel.aprsIsIgate != null) add('IGate', yesNo(channel.aprsIsIgate), true)
    add(t('landing.radio.status'), t('landing.radio.active'))
  } else if (channel.repeaterMode === 'digital') {
    add('Shift', shiftText, true)
    add('Color code', channel.dmrColorCode != null ? String(channel.dmrColorCode) : null, true)
    const network = channel.dmrNetwork
    add(
      t('landing.radio.network'),
      network === 'other' ? t('landing.radio.networkOther') : network ? DMR_NETWORKS[network] : null,
    )
    const talkgroups = (channel.talkgroups ?? [])
      .filter((group) => group.isStatic)
      .map((group) => Number(group.talkgroupId))
      .sort((a, b) => a - b)
      .slice(0, 3)
    add('Talkgroup', talkgroups.join(', '), true)
  } else {
    add('Shift', shiftText, true)
    add(t('landing.radio.tone'), tone)
    add(t('landing.radio.mode'), 'FM')
    const altitude = parseFrequency(channel.altitude)
    add(t('landing.radio.altitude'), altitude != null ? `${altitude} m` : null)
  }
  return pairs.slice(0, PAIR_COUNT)
}

function toView(channel: CommunicationChannel, meterBase: number, t: Translate): LandingChannelView {
  const kind = KINDS[channel.type]
  const isRepeater = kind === 'repeater'
  const aprs = kind === 'aprs' ? parseFrequency(channel.aprsFrequency) ?? parseFrequency(channel.txFrequency) : undefined
  const tx = (kind === 'aprs' ? aprs : parseFrequency(channel.txFrequency)) ?? null
  const rx = (kind === 'aprs' ? aprs : parseFrequency(channel.rxFrequency)) ?? null
  const shiftText = isRepeater ? formatShift(channel.offset, tx, rx) : null
  const tone =
    formatTone(channel.rxCtcssTone, channel.rxDcsCode, channel.rxDcsPolarity) ??
    formatTone(channel.txCtcssTone, channel.txDcsCode, channel.txDcsPolarity)
  const isDmr = isRepeater && (channel.repeaterMode === 'digital' || channel.repeaterMode === 'mixed')

  const place = channel.district?.trim() || channel.city?.trim() || channel.branch?.city?.trim() || null
  const typeName = isRepeater ? t(typeNameKey(channel, tx)) : kind === 'echolink' ? 'EchoLink' : 'APRS'

  return {
    id: channel.id,
    kind,
    isDmr,
    name: place ? `${typeName} · ${place}` : typeName,
    typeName,
    typeLatin: !isRepeater,
    place,
    tx,
    rx,
    txText: formatFrequency(tx) ?? EMPTY_FREQUENCY,
    rxText: formatFrequency(rx) ?? EMPTY_FREQUENCY,
    shiftText,
    tone,
    colorCode: isDmr ? channel.dmrColorCode ?? null : null,
    annunciators: {
      mem: true,
      fm: !isRepeater || channel.repeaterMode !== 'digital',
      dmr: isDmr,
      shift: shiftText != null,
      tone: tone != null,
    },
    pairs: lcdPairs(channel, shiftText, tone, t),
    latitude: parseFrequency(channel.latitude) ?? null,
    longitude: parseFrequency(channel.longitude) ?? null,
    meterBase,
  }
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j]!, result[i]!]
  }
  return result
}

interface LandingSnapshot {
  items: { channel: CommunicationChannel; meterBase: number }[]
  keyIds: string[]
}

/**
 * Fetched once per page load: the list, the repeater key shuffle and the meter bases are reused on
 * every later mount. A failed fetch is not kept, so the next mount retries.
 */
let snapshot: LandingSnapshot | null = null
let pendingSnapshot: Promise<LandingSnapshot> | null = null

async function fetchSnapshot(): Promise<LandingSnapshot> {
  const response = await api.get<CommunicationChannelListResponse>('/communication-channel?pageSize=200&excludePersonal=true')
  const list = (response.data ?? []).filter((channel) => channel.type in KINDS)
  const repeaters = list.filter((channel) => channel.type === 'vhf_uhf_repeater')
  return {
    items: list.map((channel) => ({ channel, meterBase: 6 + Math.floor(Math.random() * 8) })),
    keyIds: shuffle(repeaters.map((channel) => channel.id)).slice(0, KEY_COUNT),
  }
}

function loadSnapshot(): Promise<LandingSnapshot> {
  if (snapshot) return Promise.resolve(snapshot)
  if (!pendingSnapshot) {
    pendingSnapshot = fetchSnapshot()
      .then((result) => {
        snapshot = result
        return result
      })
      .finally(() => {
        pendingSnapshot = null
      })
  }
  return pendingSnapshot
}

export function useLandingChannels(): LandingChannelsContext {
  const { t } = useI18n()

  const state = ref<LandingChannelState>('loading')
  const loaded = shallowRef<{ channel: CommunicationChannel; meterBase: number }[]>([])
  const keyIds = shallowRef<string[]>([])
  const selectedIndex = ref(-1)
  const lastInteractionAt = ref(0)

  const channels = computed(() => loaded.value.map((item) => toView(item.channel, item.meterBase, t)))

  const repeaterKeys = computed(() =>
    Array.from(
      { length: KEY_COUNT },
      (_, slot) => channels.value.find((view) => view.id === keyIds.value[slot]) ?? null,
    ),
  )

  const stations = computed(() => {
    const picked = new Set<LandingChannelView>()
    for (const kind of ['echolink', 'aprs'] as const) {
      const first = channels.value.find((view) => view.kind === kind)
      if (first) picked.add(first)
    }
    for (const view of repeaterKeys.value) {
      if (view && picked.size < STATION_COUNT) picked.add(view)
    }
    return channels.value.filter((view) => picked.has(view))
  })

  const selected = computed(() => channels.value[selectedIndex.value] ?? null)

  function select(id: string | number) {
    const index = channels.value.findIndex((view) => view.id === id)
    if (index >= 0) selectedIndex.value = index
  }

  function step(delta: number) {
    const count = channels.value.length
    if (!count) return
    selectedIndex.value = (((selectedIndex.value + delta) % count) + count) % count
  }

  function markInteraction() {
    lastInteractionAt.value = Date.now()
  }

  async function load() {
    try {
      const result = await loadSnapshot()
      keyIds.value = result.keyIds
      loaded.value = result.items
      const first = result.items.findIndex((item) => item.channel.id === result.keyIds[0])
      selectedIndex.value = result.items.length ? Math.max(first, 0) : -1
      state.value = result.items.length ? 'ready' : 'empty'
    } catch {
      state.value = 'error'
    }
  }

  void load()

  return {
    state,
    channels,
    repeaterKeys,
    stations,
    selectedIndex,
    selected,
    select,
    step,
    lastInteractionAt,
    markInteraction,
  }
}

const LANDING_CHANNELS: InjectionKey<LandingChannelsContext> = Symbol('landingChannels')

export function provideLandingChannels(): LandingChannelsContext {
  const context = useLandingChannels()
  provide(LANDING_CHANNELS, context)
  return context
}

export function injectLandingChannels(): LandingChannelsContext {
  const context = inject(LANDING_CHANNELS)
  if (!context) throw new Error('Landing channels are not provided')
  return context
}
