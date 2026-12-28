import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { EquipmentStation, IgateMode, StationInput } from '@/types/communication-channel'
import { DEFAULT_COUNTRY, emptyLocation, type LocationValue } from '@/types/location'

/** State of the iGate/digipeater station section of the equipment sheets (#210). */
export function useStationForm() {
  const { t } = useI18n()

  /** The station saved on the equipment; consent is asked only when there is none. */
  const existing = ref<EquipmentStation | null>(null)
  const enabled = ref(false)
  const ssid = ref<string | undefined>(undefined)
  const isIgate = ref(false)
  const igateMode = ref<IgateMode>('rx_only')
  const isDigipeater = ref(false)
  const aprsPath = ref('')
  const place = ref<LocationValue>(emptyLocation())
  const consent = ref(false)
  const submitted = ref(false)
  /** The saved station as a request, to leave an unchanged one out of the update. */
  let initial = ''

  const hasPoint = computed(() => place.value.lat != null && place.value.lng != null)

  const errors = computed(() => {
    if (!submitted.value || !enabled.value) return {}
    return {
      ssid: ssid.value === undefined ? t('station.ssidRequired') : undefined,
      role: !isIgate.value && !isDigipeater.value ? t('station.roleRequired') : undefined,
      location: hasPoint.value ? undefined : t('station.locationRequired'),
      consent: !existing.value && !consent.value ? t('station.consentRequired') : undefined,
    }
  })

  function input(): StationInput {
    return {
      ssid: ssid.value!,
      isIgate: isIgate.value,
      igateMode: isIgate.value ? igateMode.value : undefined,
      isDigipeater: isDigipeater.value,
      aprsPath: (isDigipeater.value && aprsPath.value.trim()) || undefined,
      latitude: place.value.lat!,
      longitude: place.value.lng!,
      country: place.value.country || undefined,
      city: place.value.city || undefined,
      district: place.value.district || undefined,
    }
  }

  function reset(station: EquipmentStation | null = null) {
    existing.value = station
    enabled.value = !!station
    ssid.value = station?.ssid
    isIgate.value = station?.isIgate ?? false
    igateMode.value = station?.igateMode ?? 'rx_only'
    isDigipeater.value = station?.isDigipeater ?? false
    aprsPath.value = station?.aprsPath ?? ''
    place.value = station
      ? {
          country: station.country || DEFAULT_COUNTRY,
          city: station.city ?? '',
          district: station.district ?? '',
          lat: Number(station.latitude),
          lng: Number(station.longitude),
        }
      : emptyLocation()
    consent.value = false
    submitted.value = false
    initial = station ? JSON.stringify(input()) : ''
  }

  /** Shows the field errors; `false` blocks the save. */
  function validate(): boolean {
    submitted.value = true
    return !Object.values(errors.value).some(Boolean)
  }

  /** The `station` part of the request: omitted when unchanged, `null` deletes. */
  function payload(): { station?: StationInput | null } {
    if (!enabled.value) return existing.value ? { station: null } : {}
    const station = input()
    if (!existing.value) return { station: { ...station, publicConsent: true } }
    return JSON.stringify(station) === initial ? {} : { station }
  }

  return {
    existing,
    enabled,
    ssid,
    isIgate,
    igateMode,
    isDigipeater,
    aprsPath,
    place,
    consent,
    errors,
    reset,
    validate,
    payload,
  }
}

export type StationForm = ReturnType<typeof useStationForm>

/** The base call sign of a station call sign (`TA1ABC-10` → `TA1ABC`). */
export function baseCallSign(stationCallSign: string): string {
  return stationCallSign.replace(/-\d+$/, '')
}
