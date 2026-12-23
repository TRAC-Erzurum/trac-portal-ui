<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FormField, FormSheet, LocationField } from '@/components/shared'
import { api } from '@/lib/api'
import { toast } from 'vue-sonner'
import { useFormValidation } from '@/composables'
import {
  DEFAULT_COUNTRY,
  emptyLocation,
  isSameLocation,
  toLocationPayload,
  type LocationValue,
} from '@/types/location'

interface Attendee {
  id: string
  callSign: string
  name?: string
  country?: string
  city?: string
  district?: string
  readability?: number
  signalStrength?: number
}

const props = defineProps<{
  open: boolean
  attendee: Attendee
  netId: string
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'updated': []
}>()

const { t } = useI18n()

const isSubmitting = ref(false)
const isSubmitted = ref(false)
const form = ref({
  name: '',
  location: emptyLocation(),
  readability: 5,
  signalStrength: 9
})

let initialLocation: LocationValue = emptyLocation()

// Form validation setup
const validators = computed(() => ({
  name: [
    (_value: string) => {
      const name = form.value.name?.trim()
      return name && name.length > 0 ? true : t('form.validation.required')
    }
  ]
}))

const { validateForm, getFieldError, shouldShowError, fieldErrors } = useFormValidation(
  validators.value,
  { name: form }
)

watch(() => [props.open, props.attendee] as const, ([open, attendee]) => {
  if (open && attendee) {
    isSubmitted.value = false
    fieldErrors.value = {}
    initialLocation = {
      ...emptyLocation(),
      country: attendee.country || DEFAULT_COUNTRY,
      city: attendee.city?.trim() || '',
      district: attendee.district?.trim() || '',
    }
    form.value = {
      name: attendee.name || '',
      location: initialLocation,
      readability: attendee.readability || 5,
      signalStrength: attendee.signalStrength || 9
    }
  }
}, { immediate: true, deep: true })

const handleSubmit = async () => {
  isSubmitted.value = true

  // Validate form
  const isFormValid = validateForm()
  if (!isFormValid) {
    return
  }

  const { country, city, district } = toLocationPayload(form.value.location)

  isSubmitting.value = true
  try {
    await api.patch(`/net/${props.netId}/attendee/${props.attendee.id}`, {
      name: (form.value.name || '').trim() || null,
      // An untouched location is not sent, so legacy values do not block other edits.
      ...(isSameLocation(form.value.location, initialLocation) ? {} : { country, city, district }),
      readability: form.value.readability,
      signalStrength: form.value.signalStrength
    })
    
    toast.success(t('netDetail.attendeeUpdated'))
    emit('updated')
  } catch (error) {
    toast.error(t('error.serverError'))
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <FormSheet
    :open="open"
    size="sm"
    :title="t('netDetail.editAttendee')"
    :description="attendee.callSign"
    :submitting="isSubmitting"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <FormField
      v-slot="{ field }"
      :label="t('form.fullName')"
      :error="shouldShowError('name', isSubmitted) ? getFieldError('name') : undefined"
    >
      <Input v-bind="field" v-model="form.name" :placeholder="t('form.fullNamePlaceholder')" />
    </FormField>

    <LocationField v-model="form.location" :show-map="false" id-prefix="edit-attendee" />

    <div class="grid grid-cols-2 gap-4">
      <FormField v-slot="{ field }" :label="t('operators.readability')">
        <Select v-model="form.readability">
          <SelectTrigger v-bind="field" class="w-full">
            <SelectValue>{{ form.readability }}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="r in 5" :key="r" :value="r">{{ r }}</SelectItem>
          </SelectContent>
        </Select>
      </FormField>
      <FormField v-slot="{ field }" :label="t('operators.signal')">
        <Select v-model="form.signalStrength">
          <SelectTrigger v-bind="field" class="w-full">
            <SelectValue>{{ form.signalStrength }}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="s in 9" :key="s" :value="s">{{ s }}</SelectItem>
          </SelectContent>
        </Select>
      </FormField>
    </div>
  </FormSheet>
</template>
