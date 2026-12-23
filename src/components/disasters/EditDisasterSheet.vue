<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import DisasterFormFields from '@/components/disasters/DisasterFormFields.vue'
import { useDisasterForm } from '@/components/disasters/useDisasterForm'
import { FormSheet } from '@/components/shared'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import type { Disaster, DisasterMetadata } from '@/types/disaster'
import { DEFAULT_COUNTRY, emptyLocation, type LocationValue } from '@/types/location'

const props = defineProps<{
  open: boolean
  disaster: Disaster | null
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  updated: [disaster: Disaster]
}>()

const { t } = useI18n()

const { name, type, magnitude, epicenterLocation, affectedCitiesInput, applyToMetadata, validation } =
  useDisasterForm()
let initialEpicenter: LocationValue = emptyLocation()
const isLoading = ref(false)

function loadFromDisaster(disaster: Disaster) {
  name.value = disaster.name
  type.value = disaster.type
  magnitude.value =
    disaster.metadata?.magnitude != null
      ? Number(disaster.metadata.magnitude).toFixed(1)
      : ''
  const metadata = disaster.metadata
  const lat = metadata?.epicenterLat
  const lng = metadata?.epicenterLng
  const hasPoint = lat != null && lng != null
  initialEpicenter = {
    country: metadata?.epicenterCountry || DEFAULT_COUNTRY,
    city: metadata?.epicenterCity ?? '',
    district: metadata?.epicenterDistrict ?? '',
    lat: hasPoint ? lat : null,
    lng: hasPoint ? lng : null,
  }
  epicenterLocation.value = { ...initialEpicenter }
  affectedCitiesInput.value = disaster.metadata?.affectedCities?.join(', ') ?? ''
  validation.resetValidation()
}

watch(
  () => [props.open, props.disaster] as const,
  ([isOpen, disaster]) => {
    if (isOpen && disaster) loadFromDisaster(disaster)
  },
)

async function handleSubmit() {
  if (!validation.submitForm() || !props.disaster) return

  isLoading.value = true
  try {
    // The API replaces metadata as a whole: keep what is stored and change only what was edited.
    const metadata: DisasterMetadata = { ...props.disaster.metadata }
    delete metadata.magnitude
    delete metadata.affectedCities
    applyToMetadata(metadata, initialEpicenter)

    const disaster = await api.patch<Disaster>(`/disaster/${props.disaster.id}`, {
      name: name.value.trim(),
      type: type.value,
      metadata,
    })

    toast.success(t('disaster.updateSuccess'))
    emit('updated', disaster)
    emit('update:open', false)
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <FormSheet
    :open="open"
    size="sm"
    :title="t('disaster.edit')"
    :description="t('disaster.editDescription')"
    :submitting="isLoading"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <DisasterFormFields
      v-model:name="name"
      v-model:type="type"
      v-model:magnitude="magnitude"
      v-model:epicenter-location="epicenterLocation"
      v-model:affected-cities="affectedCitiesInput"
      id-prefix="edit-disaster"
      location-id-prefix="disaster-epicenter-edit"
      :name-error="validation.errorOf('name')"
      @name-blur="validation.touchField('name')"
    />
  </FormSheet>
</template>
