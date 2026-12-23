import { computed, ref, watch } from 'vue'
import { useAsyncStaleGuard } from '@/composables'
import { api } from '@/lib/api'
import { roundFrequency } from '@/lib/formatters'
import type { CommunicationChannelType } from '@/types/communication-channel'
import { emptyLocation, type LocationValue } from '@/types/location'

export type RepeaterMode = 'analog' | 'digital' | 'mixed'
export type DmrNetwork = 'brandmeister' | 'tgif' | 'freedmr' | 'other'
export type ToneType = 'none' | 'ctcss' | 'dcs'
export type DcsPolarity = 'N' | 'I'
export type IgateMode = 'rx_only' | 'tx_rx'
export type DigipeaterType = 'fill_in' | 'wide'

export interface TalkgroupEntry {
  talkgroupId: number | undefined
  talkgroupName: string
  timeslot: number
  isStatic: boolean
}

/** Raw value of a frequency input: a number (create sheet) or text (edit sheet). */
export type FrequencyInput = number | string | undefined

/**
 * How a sheet keeps a frequency (MHz) while it is edited. The create sheet uses number inputs, the
 * edit sheet uses text inputs so stored values keep their decimals ("431.500", "431.5625").
 */
interface FrequencyFormat {
  empty: FrequencyInput
  parse: (value: FrequencyInput) => number | undefined
  format: (mhz: number) => FrequencyInput
}

interface CommChannelFormOptions {
  frequency: FrequencyFormat
  /** Province of the branch, for the "outside the province" warning. */
  branchCity: () => string | undefined
  /** Runs after the user moves the map point. */
  onPointChange?: (place: LocationValue) => void
}

/** Shared state of the create and edit channel sheets. Loading and payloads stay in each sheet. */
export function useCommChannelForm(options: CommChannelFormOptions) {
  const { empty, parse, format } = options.frequency

  const type = ref<CommunicationChannelType>('vhf_uhf_repeater')
  const description = ref('')
  const brand = ref('')

  // Location
  const location = ref('')
  const place = ref<LocationValue>(emptyLocation())
  const altitude = ref<number | undefined>()
  const coverage = ref('')

  const elevationGuard = useAsyncStaleGuard()
  let elevationRequest: Promise<void> = Promise.resolve()

  async function fetchAltitude(lat: number | null, lng: number | null) {
    const token = elevationGuard.beginReplace()
    if (lat == null || lng == null) return
    try {
      const data = await api.get<{ elevation: number | null }>(
        `/qth/elevation?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
      )
      if (elevationGuard.isCurrent(token) && typeof data.elevation === 'number') {
        altitude.value = data.elevation
      }
    } catch {
      // Altitude is optional: leave it empty.
    }
  }

  // Only user changes arrive here, so loading the sheet never overwrites a saved altitude.
  function onPlaceChange(next: LocationValue) {
    const pointChanged = next.lat !== place.value.lat || next.lng !== place.value.lng
    place.value = next
    if (!pointChanged) return
    altitude.value = undefined
    elevationRequest = fetchAltitude(next.lat, next.lng)
    options.onPointChange?.(next)
  }

  /** Resolves when the altitude of the last selected point has arrived or failed. */
  const waitForAltitude = () => elevationRequest

  const branchProvince = computed(() => (options.branchCity() ?? '').trim())
  const outsideBranchProvince = computed(() => {
    const city = place.value.city.trim()
    if (!city || !branchProvince.value) return false
    return city.toLocaleLowerCase('tr') !== branchProvince.value.toLocaleLowerCase('tr')
  })

  // Frequencies: TX is entered, then offset and RX follow each other.
  const rxFrequency = ref<FrequencyInput>(empty)
  const txFrequency = ref<FrequencyInput>(empty)
  const offset = ref<number | undefined>()
  /** Set while stored values are loaded, so they are not recalculated from each other. */
  const isFrequencySyncPaused = ref(false)

  const hasTxFrequency = computed(() => {
    const tx = parse(txFrequency.value)
    return tx !== undefined && tx > 0
  })

  watch(offset, (newOffset) => {
    const tx = parse(txFrequency.value)
    if (isFrequencySyncPaused.value || !hasTxFrequency.value || tx === undefined || newOffset === undefined) return
    rxFrequency.value = format(roundFrequency(tx + newOffset / 1000))
  })

  watch(rxFrequency, (newRx) => {
    const tx = parse(txFrequency.value)
    const rx = parse(newRx)
    if (isFrequencySyncPaused.value || !hasTxFrequency.value || tx === undefined || rx === undefined) return
    offset.value = Math.round((rx - tx) * 1000 * 10) / 10
  })

  const offsetDisplay = computed(() => {
    if (offset.value === undefined) return ''
    const sign = offset.value >= 0 ? '+' : ''
    return `${sign}${offset.value} kHz`
  })

  // Analog tones
  const txToneType = ref<ToneType>('none')
  const rxToneType = ref<ToneType>('none')
  const txCtcssTone = ref<number | undefined>()
  const rxCtcssTone = ref<number | undefined>()
  const txDcsCode = ref('')
  const txDcsPolarity = ref<DcsPolarity>('N')
  const rxDcsCode = ref('')
  const rxDcsPolarity = ref<DcsPolarity>('N')

  // DMR
  const repeaterMode = ref<RepeaterMode>('analog')
  const dmrColorCode = ref<number | undefined>()
  const dmrNetwork = ref<DmrNetwork | undefined>()
  const dmrRepeaterId = ref<number | undefined>()
  const talkgroups = ref<TalkgroupEntry[]>([])

  function addTalkgroup() {
    talkgroups.value.push({ talkgroupId: undefined, talkgroupName: '', timeslot: 1, isStatic: true })
  }

  function removeTalkgroup(index: number) {
    talkgroups.value.splice(index, 1)
  }

  const talkgroupsPayload = () =>
    talkgroups.value
      .filter(tg => tg.talkgroupId)
      .map(tg => ({
        talkgroupId: tg.talkgroupId,
        talkgroupName: tg.talkgroupName || undefined,
        timeslot: tg.timeslot,
        isStatic: tg.isStatic,
      }))

  // Echolink
  const echolinkNode = ref('')
  const echolinkName = ref('')

  // APRS
  const aprsFrequency = ref<FrequencyInput>(empty)
  const aprsIsIgate = ref(false)
  const aprsIsDigipeater = ref(false)
  const aprsIgateMode = ref<IgateMode>('rx_only')
  const aprsDigipeaterType = ref<DigipeaterType>('wide')
  const aprsPath = ref('')
  const aprsServer = ref('')

  // Visible sections
  const showLocationFields = computed(() => type.value === 'vhf_uhf_repeater' || type.value === 'aprs')
  const showRepeaterFields = computed(() => type.value === 'vhf_uhf_repeater')
  const showAnalogFields = computed(
    () => showRepeaterFields.value && (repeaterMode.value === 'analog' || repeaterMode.value === 'mixed'),
  )
  const showDmrFields = computed(
    () => showRepeaterFields.value && (repeaterMode.value === 'digital' || repeaterMode.value === 'mixed'),
  )
  const showEcholinkFields = computed(() => type.value === 'echolink')
  const showAprsFields = computed(() => type.value === 'aprs')

  /** Back to an empty form; drops a pending altitude request. */
  function reset() {
    type.value = 'vhf_uhf_repeater'
    description.value = ''
    brand.value = ''
    location.value = ''
    place.value = emptyLocation()
    elevationGuard.beginReplace()
    elevationRequest = Promise.resolve()
    altitude.value = undefined
    coverage.value = ''
    rxFrequency.value = empty
    txFrequency.value = empty
    offset.value = undefined
    txToneType.value = 'none'
    rxToneType.value = 'none'
    txCtcssTone.value = undefined
    rxCtcssTone.value = undefined
    txDcsCode.value = ''
    txDcsPolarity.value = 'N'
    rxDcsCode.value = ''
    rxDcsPolarity.value = 'N'
    repeaterMode.value = 'analog'
    dmrColorCode.value = undefined
    dmrNetwork.value = undefined
    dmrRepeaterId.value = undefined
    talkgroups.value = []
    echolinkNode.value = ''
    echolinkName.value = ''
    aprsFrequency.value = empty
    aprsIsIgate.value = false
    aprsIsDigipeater.value = false
    aprsIgateMode.value = 'rx_only'
    aprsDigipeaterType.value = 'wide'
    aprsPath.value = ''
    aprsServer.value = ''
  }

  return {
    type,
    description,
    brand,
    location,
    place,
    altitude,
    coverage,
    onPlaceChange,
    waitForAltitude,
    branchProvince,
    outsideBranchProvince,
    rxFrequency,
    txFrequency,
    offset,
    offsetDisplay,
    hasTxFrequency,
    isFrequencySyncPaused,
    txToneType,
    rxToneType,
    txCtcssTone,
    rxCtcssTone,
    txDcsCode,
    txDcsPolarity,
    rxDcsCode,
    rxDcsPolarity,
    repeaterMode,
    dmrColorCode,
    dmrNetwork,
    dmrRepeaterId,
    talkgroups,
    addTalkgroup,
    removeTalkgroup,
    talkgroupsPayload,
    echolinkNode,
    echolinkName,
    aprsFrequency,
    aprsIsIgate,
    aprsIsDigipeater,
    aprsIgateMode,
    aprsDigipeaterType,
    aprsPath,
    aprsServer,
    showLocationFields,
    showRepeaterFields,
    showAnalogFields,
    showDmrFields,
    showEcholinkFields,
    showAprsFields,
    reset,
  }
}

export type CommChannelForm = ReturnType<typeof useCommChannelForm>
