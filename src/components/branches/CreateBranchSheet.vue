<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FormSheet } from '@/components/shared'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { emptyLocation, isSameLocation, toLocationPayload } from '@/types/location'
import BranchFormFields from './BranchFormFields.vue'
import { useBranchForm } from './useBranchForm'

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'created': []
}>()

const { t } = useI18n()

const form = useBranchForm()
const { name, type, location, address, phone, email, validate, load, callSignsPayload } = form

const isLoading = ref(false)

watch(() => props.open, (isOpen) => {
  if (isOpen) {
    load({
      name: '',
      type: 'branch',
      location: emptyLocation(),
      address: '',
      phone: '',
      email: '',
      callSigns: [{ callSign: '', isDefault: true }],
    })
  }
})

async function handleSubmit() {
  if (!validate()) return

  const callSigns = callSignsPayload()

  isLoading.value = true
  try {
    const { country, city } = toLocationPayload(location.value)
    const payload: Record<string, unknown> = {
      name: name.value.trim(),
      type: type.value,
      ...(isSameLocation(location.value, emptyLocation()) ? {} : { country, city }),
      address: address.value.trim() || undefined,
      phone: phone.value.trim() || undefined,
      email: email.value.trim() || undefined
    }

    if (callSigns.length > 0) {
      payload.callSigns = callSigns
    }

    await api.post('/branches', payload)

    toast.success(t('branches.createSuccess'))
    emit('created')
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
    :open="props.open"
    size="sm"
    :title="t('branches.create')"
    :description="t('branches.createDescription')"
    :submitting="isLoading"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <BranchFormFields :form="form" id-prefix="create-branch" />
  </FormSheet>
</template>
