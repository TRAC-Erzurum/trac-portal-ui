<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FormField, FormSheet, LocationField } from '@/components/shared'
import { Input } from '@/components/ui/input'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import {
  DEFAULT_COUNTRY,
  emptyLocation,
  isSameLocation,
  toLocationPayload,
  type LocationValue,
} from '@/types/location'

interface Operator {
  id: string
  callSign: string
  prefix?: string
  suffix?: string
  fullName?: string
  country?: string
  city?: string
  district?: string
  gridSquare?: string
  dmrId?: number | null
  user?: {
    id: string
    fullName?: string
    email?: string
  }
}

const props = defineProps<{
  open: boolean
  operator: Operator
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'updated': []
}>()

const { t } = useI18n()

const fullName = ref('')
const location = ref<LocationValue>(emptyLocation())
let initialLocation: LocationValue = emptyLocation()
const dmrId = ref<number | undefined>()
const isLoading = ref(false)

watch(() => props.open, (isOpen) => {
  if (isOpen) {
    fullName.value = props.operator.fullName || props.operator.user?.fullName || ''
    // Coordinates are never returned for another operator: only the grid square is known.
    initialLocation = {
      country: props.operator.country?.trim() || DEFAULT_COUNTRY,
      city: props.operator.city?.trim() || '',
      district: props.operator.district?.trim() || '',
      lat: null,
      lng: null,
      gridSquare: props.operator.gridSquare?.trim().toUpperCase() || null,
    }
    location.value = { ...initialLocation }
    dmrId.value = props.operator.dmrId ?? undefined
  }
})

async function handleSubmit() {
  isLoading.value = true
  try {
    await api.patch(`/operator/${props.operator.id}`, {
      fullName: fullName.value?.trim() || null,
      ...(isSameLocation(location.value, initialLocation) ? {} : toLocationPayload(location.value)),
      dmrId: dmrId.value ?? null,
    })

    toast.success(t('profile.profileUpdated'))
    emit('updated')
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
    :title="t('operators.editOperator')"
    :description="operator.callSign"
    body-class="space-y-6"
    :submitting="isLoading"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <FormField id="fullName" v-slot="{ field }" :label="t('form.fullName')">
      <Input
        v-bind="field"
        v-model="fullName"
        type="text"
        :placeholder="t('form.fullNamePlaceholder')"
      />
    </FormField>

    <FormField id="dmrId" v-slot="{ field }" :label="t('profile.dmrId')" :hint="t('profile.dmrIdHint')">
      <Input v-bind="field" v-model.number="dmrId" type="number" placeholder="2860001" />
    </FormField>

    <FormField :label="t('profile.qth')" group>
      <LocationField v-model="location" id-prefix="adminOperatorLocation" :standalone="false" />
    </FormField>
  </FormSheet>
</template>
