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
