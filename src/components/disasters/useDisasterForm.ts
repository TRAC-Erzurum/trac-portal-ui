import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { requiredRule, useFormValidation } from '@/composables'
import type { DisasterMetadata, DisasterType } from '@/types/disaster'
import {
  emptyLocation,
  isSameLocation,
  toLocationPayload,
  type LocationValue,
} from '@/types/location'

function epicenterMetadata(location: LocationValue): DisasterMetadata {
  const fields = toLocationPayload(location)
  const label = [location.district, location.city].filter(Boolean).join(', ')
  return {
    epicenterLat: fields.latitude ?? undefined,
    epicenterLng: fields.longitude ?? undefined,
    epicenterCountry: fields.country ?? undefined,
    epicenterCity: fields.city ?? undefined,
    epicenterDistrict: fields.district ?? undefined,
    epicenter: label || undefined,
  }
}

/** Form state shared by the create and edit disaster sheets. */
export function useDisasterForm() {
  const name = ref('')
  const type = ref<DisasterType>('EARTHQUAKE_DRILL')
  const magnitude = ref('')
  const epicenterLocation = ref<LocationValue>(emptyLocation())
  const affectedCitiesInput = ref('')

  const { t } = useI18n()
  const validation = useFormValidation(
    { name: [(value) => requiredRule(t('form.validation.required'))(value)] },
    { name },
  )

  function parseAffectedCities(): string[] | undefined {
    const cities = affectedCitiesInput.value
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
    return cities.length > 0 ? cities : undefined
  }

  /**
   * Writes the form values into `metadata`. Empty values are not written, and the epicenter is
   * written only when it differs from `initialEpicenter`.
   */
  function applyToMetadata(metadata: DisasterMetadata, initialEpicenter: LocationValue) {
    const magnitudeValue = Number(magnitude.value.trim().replace(',', '.'))
    if (magnitude.value.trim() !== '' && !Number.isNaN(magnitudeValue)) {
      metadata.magnitude = magnitudeValue
    }
    if (!isSameLocation(epicenterLocation.value, initialEpicenter)) {
      Object.assign(metadata, epicenterMetadata(epicenterLocation.value))
    }
    const cities = parseAffectedCities()
    if (cities) metadata.affectedCities = cities
  }

  return { name, type, magnitude, epicenterLocation, affectedCitiesInput, applyToMetadata, validation }
}
