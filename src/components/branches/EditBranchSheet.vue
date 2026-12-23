<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FormSheet } from '@/components/shared'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { DEFAULT_COUNTRY, emptyLocation, isSameLocation, toLocationPayload, type LocationValue } from '@/types/location'
import BranchFormFields from './BranchFormFields.vue'
import { useBranchForm } from './useBranchForm'

interface BranchCallSign {
  id: string
  callSign: string
  isDefault: boolean
}

interface Branch {
  id: string
  name: string
  type: 'branch' | 'representative'
  isHeadquarters: boolean
  isActive: boolean
  country?: string
  city?: string
  address?: string
  phone?: string
  email?: string
  callSigns: BranchCallSign[]
  createdAt: string
}

const props = defineProps<{
  open: boolean
  branch: Branch
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'updated': []
}>()

const { t } = useI18n()

const form = useBranchForm({ isHeadquarters: () => props.branch.isHeadquarters })
const { name, type, location, address, phone, email, validate, load, callSignsPayload } = form

let initialLocation: LocationValue = emptyLocation()

const isLoading = ref(false)

watch(() => props.open, (isOpen) => {
  if (isOpen && props.branch) {
    initialLocation = {
      ...emptyLocation(),
      country: props.branch.country ?? DEFAULT_COUNTRY,
      city: props.branch.city ?? '',
    }
    load({
      name: props.branch.name,
      type: props.branch.type,
      location: initialLocation,
      address: props.branch.address || '',
      phone: props.branch.phone || '',
      email: props.branch.email || '',
      callSigns: props.branch.callSigns.map(cs => ({
        id: cs.id,
        callSign: cs.callSign,
        isDefault: cs.isDefault
      })),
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
      ...(isSameLocation(location.value, initialLocation) ? {} : { country, city }),
      address: address.value.trim() || undefined,
      phone: phone.value.trim() || undefined,
      email: email.value.trim() || undefined,
    }

    // Only include type and callSigns for non-headquarters branches
    if (!props.branch.isHeadquarters) {
      payload.type = type.value
      payload.callSigns = callSigns
    }

    await api.patch(`/branches/${props.branch.id}`, payload)

    toast.success(t('branches.updateSuccess'))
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
    :open="props.open"
    size="sm"
    :title="t('branches.edit')"
    :description="t('branches.editDescription')"
    :submitting="isLoading"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <BranchFormFields
      :form="form"
      id-prefix="edit-branch"
      :headquarters="props.branch.isHeadquarters"
      multiline-address
    />
  </FormSheet>
</template>
