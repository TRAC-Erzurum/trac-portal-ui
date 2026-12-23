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
import { emptyLocation } from '@/types/location'

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  created: [disaster: Disaster]
}>()

const { t } = useI18n()

const { name, type, magnitude, epicenterLocation, affectedCitiesInput, applyToMetadata, validation } =
  useDisasterForm()
const isLoading = ref(false)

function resetForm() {
  name.value = ''
  type.value = 'EARTHQUAKE_DRILL'
  magnitude.value = ''
  epicenterLocation.value = emptyLocation()
  affectedCitiesInput.value = ''
  validation.resetValidation()
}

watch(() => props.open, (isOpen) => {
  if (isOpen) resetForm()
})

async function handleSubmit() {
  if (!validation.submitForm()) return

  isLoading.value = true
  try {
    const metadata: DisasterMetadata = {}
    applyToMetadata(metadata, emptyLocation())

    const disaster = await api.post<Disaster>('/disaster', {
      name: name.value.trim(),
      type: type.value,
      metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
    })

    toast.success(t('disaster.createSuccess'))
    emit('created', disaster)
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
    :title="t('disaster.create')"
    :description="t('disaster.createDescription')"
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
      id-prefix="disaster"
      location-id-prefix="disaster-epicenter"
      :name-placeholder="t('disaster.namePlaceholder')"
      :cities-placeholder="t('disaster.affectedCitiesPlaceholder')"
      :name-error="validation.errorOf('name')"
      @name-blur="validation.touchField('name')"
    />
  </FormSheet>
</template>
