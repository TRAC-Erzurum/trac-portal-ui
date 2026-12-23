<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FormField, FormSheet, LocationField } from '@/components/shared'
import { CallSignInput } from '@/components/ui/call-sign-input'
import { Input } from '@/components/ui/input'
import { useAuthStore } from '@/stores/auth'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { isValidCallSignFormat } from '@/lib/callsign'
import { emptyLocation, isSameLocation, toLocationPayload } from '@/types/location'

defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'updated': []
}>()

const { t } = useI18n()
const authStore = useAuthStore()

const callSign = ref('')
const location = ref(emptyLocation())
const dmrId = ref<number | undefined>()
const isLoading = ref(false)
const isSubmitted = ref(false)

const callSignError = computed(() => {
  if (!isSubmitted.value) return ''
  const value = callSign.value.trim()
  if (!value) return t('form.validation.required')
  if (!isValidCallSignFormat(value, { allowSlashes: false })) {
    return t('error.callSignPlainOnly')
  }
  return ''
})

function resetForm() {
  callSign.value = ''
  location.value = emptyLocation()
  dmrId.value = undefined
  isSubmitted.value = false
}

function handleOpenChange(isOpen: boolean) {
  if (!isOpen) resetForm()
  emit('update:open', isOpen)
}

async function handleSubmit() {
  isSubmitted.value = true
  if (callSignError.value) return

  isLoading.value = true
  try {
    await api.post('/user/operator', {
      callSign: callSign.value.trim(),
      ...(isSameLocation(location.value, emptyLocation()) ? {} : toLocationPayload(location.value)),
      dmrId: dmrId.value ?? undefined,
    })

    await authStore.checkAuth()
    toast.success(t('profile.operatorSetSuccess'))
    emit('updated')
    emit('update:open', false)
    resetForm()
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
    :title="t('profile.setOperator')"
    :description="t('profile.setOperatorDesc')"
    body-class="space-y-6"
    :submitting="isLoading"
    @update:open="handleOpenChange"
    @submit="handleSubmit"
  >
    <FormField
      id="setOperatorCallSign"
      v-slot="{ field }"
      :label="t('form.callSign')"
      required
      :error="callSignError"
    >
      <CallSignInput v-bind="field" v-model="callSign" />
    </FormField>

    <FormField
      id="setOperatorDmrId"
      v-slot="{ field }"
      :label="t('profile.dmrId')"
      :hint="t('profile.dmrIdHint')"
    >
      <Input v-bind="field" v-model.number="dmrId" type="number" placeholder="2860001" />
    </FormField>

    <FormField :label="t('profile.qth')" group>
      <LocationField v-model="location" id-prefix="setOperatorLocation" :standalone="false" />
    </FormField>
  </FormSheet>
</template>
