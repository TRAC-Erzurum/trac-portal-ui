export interface AprsEquipmentRef {
  id: string
  label: string | null
  categoryName: string
}

export interface AprsSymbolCode {
  table: string
  code: string
}

export interface AprsSendingDevice {
  class: string | null
  vendor: string | null
  model: string | null
}

export interface AprsDevice {
  id: string
  ssid: string
  /** With SSID */
  callSign: string
  label: string | null
  equipment: AprsEquipmentRef | null
  lastHeardAt: string | null
  lastGridSquare: string | null
  lastSymbol: AprsSymbolCode | null
  lastDevice: AprsSendingDevice | null
  createdAt: string
}

export interface AprsMe {
  callSign: string
  consentAcceptedAt: string | null
  connectionState: 'connected' | 'disconnected' | null
  devices: AprsDevice[]
}

export interface AprsEquipmentOptions {
  equipment: AprsEquipmentRef[]
  categories: { id: string; name: string }[]
}

export interface AprsSettings {
  loginCallSign: string | null
  loginSsid: string | null
  configured: boolean
  connections: {
    loginId: string
    connected: boolean
    connectedSince: string | null
    lastLineAt: string | null
    userCount: number
  }[]
}

/** A station of the map layer (`GET /aprs/stations`). */
export interface AprsStation {
  /** With SSID; bare for SSID 0 */
  callSign: string
  baseCallSign: string
  own: boolean
  latitude: number
  longitude: number
  positionAt: string
  lastHeardAt: string
  speedKmh: number | null
  symbol: AprsSymbolCode | null
  device: AprsSendingDevice | null
  link: AprsLink | null
  /** Start of the current continuous run of positions; `null` when it has ended. */
  heardSince: string | null
  courseDeg: number | null
  altitudeM: number | null
  /** Above 0 the position is deliberately imprecise. */
  ambiguity: number
  /** In travel order; empty for internet-only and unknown packets. */
  hops: AprsHop[]
  comment: string | null
  label: string | null
  /** Sent only when the caller may open it. */
  equipment: { id: string; label: string; operatorId: string } | null
}

export type AprsLink = 'dmr' | 'rf' | 'internet'

export interface AprsHop {
  role: 'radio' | 'digipeater' | 'igate' | 'dmr' | 'internet'
  callSign: string | null
}

export interface AprsStations {
  stations: AprsStation[]
  /** The caller's own stations last heard 1 to 90 days ago; used by search only. */
  ownOlder: AprsStation[]
}

/** What the station box is open for. */
export type AprsSelection =
  | { type: 'station'; callSign: string }
  | { type: 'callSign'; baseCallSign: string }

export type AprsTrackRange = '24h' | '7d' | '30d' | '90d'

export interface AprsTrackPoint {
  latitude: number
  longitude: number
  at: string
  /** Break the line before this point. */
  gapBefore: boolean
}

/** `GET /aprs/stations/:callSign/track`, oldest point first. */
export interface AprsTrack {
  callSign: string
  points: AprsTrackPoint[]
}
