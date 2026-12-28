import type { Facets } from './facets'

export type CommunicationChannelType = 'vhf_uhf_repeater' | 'echolink' | 'aprs'

export interface Branch {
  id: string
  name: string
  city?: string
}

export interface CommunicationChannel {
  id: string
  /** `null` on personal stations. */
  branchId: string | null
  type: CommunicationChannelType
  isActive: boolean
  /** Personal iGate/digipeater station registered from a member's equipment (#210). */
  isPersonal?: boolean
  stationCallSign?: string
  canActivate?: true
  canDeactivate?: true
  /** Sent to the owner and super admins only. */
  equipmentId?: string
  ownerOperatorId?: string
  branch?: Branch
  description?: string
  location?: string
  country?: string | null
  city?: string | null
  district?: string
  latitude?: number
  longitude?: number
  altitude?: number
  coverage?: string
  repeaterMode?: string
  brand?: string
  rxFrequency?: number
  txFrequency?: number
  offset?: string
  txCtcssTone?: number
  rxCtcssTone?: number
  txDcsCode?: string
  txDcsPolarity?: string
  rxDcsCode?: string
  rxDcsPolarity?: string
  echolinkNode?: string
  echolinkName?: string
  aprsFrequency?: number
  aprsIsIgate?: boolean
  aprsIsDigipeater?: boolean
  aprsIgateMode?: string
  aprsDigipeaterType?: string
  aprsPath?: string
  aprsServer?: string
  hfFrequencyRange?: string
  hfMode?: string
  dmrColorCode?: number
  dmrNetwork?: string
  dmrRepeaterId?: number
  talkgroups?: Array<{
    talkgroupId: number
    talkgroupName?: string
    timeslot: number
    isStatic: boolean
  }>
}

export type IgateMode = 'rx_only' | 'tx_rx'

/** `station` of an equipment response. */
export interface EquipmentStation {
  channelId: string
  stationCallSign: string
  ssid: string
  isIgate: boolean
  igateMode: IgateMode | null
  isDigipeater: boolean
  aprsPath: string | null
  latitude: number
  longitude: number
  country: string | null
  city: string | null
  district: string | null
  isActive: boolean
}

/** `station` of an equipment create or update request. */
export interface StationInput {
  ssid: string
  isIgate: boolean
  igateMode?: IgateMode
  isDigipeater: boolean
  aprsPath?: string
  latitude: number
  longitude: number
  country?: string
  city?: string
  district?: string
  /** Required when the station is created. */
  publicConsent?: true
}

export interface CommunicationChannelListResponse {
  data: CommunicationChannel[]
  total: number
  facets?: Facets
}
