<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FormField, FormSheet } from '@/components/shared'
import { useFormValidation } from '@/composables'
import { PasswordInput } from '@/components/ui/password-input'
import { translateError } from '@/i18n'
import type { ApiError } from '@/lib/api'

defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const { t } = useI18n()

const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const isLoading = ref(false)

const { errorOf, touchField, submitForm, resetValidation } = useFormValidation(
  {
    newPassword: [(value: string) => value.length >= 6 || t('admin.passwordTooShort')],
    confirmPassword: [
      (value: string) => !!value || t('form.validation.required'),
      (value: string) => value === newPassword.value || t('admin.passwordMismatch'),
    ],
  },
  { newPassword, confirmPassword },
)

function resetForm() {
  currentPassword.value = ''
  newPassword.value = ''
  confirmPassword.value = ''
  resetValidation()
}

function handleOpenChange(isOpen: boolean) {
  if (!isOpen) resetForm()
  emit('update:open', isOpen)
}

async function handleSubmit() {
  if (!submitForm()) return

  isLoading.value = true
  try {
    const response = await fetch(`${import.meta.env.VITE_API_URL}/user/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        currentPassword: currentPassword.value || undefined,
        newPassword: newPassword.value,
        confirmPassword: confirmPassword.value,
      }),
      credentials: 'include',
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'error.serverError' }))
      throw { message: error.message } as ApiError
    }

    toast.success(t('profile.passwordChanged'))
    resetForm()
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
    :title="t('profile.changePassword')"
    :description="t('profile.changePasswordDesc')"
    :submit-label="t('profile.changePassword')"
    :submitting="isLoading"
    @update:open="handleOpenChange"
    @submit="handleSubmit"
  >
    <FormField
      id="currentPassword"
      v-slot="{ field }"
      :label="t('profile.currentPassword')"
      :hint="t('profile.currentPasswordHint')"
    >
      <PasswordInput v-bind="field" v-model="currentPassword" placeholder="••••••••" />
    </FormField>

    <FormField
      id="newPassword"
      v-slot="{ field }"
      :label="t('profile.newPassword')"
      required
      :error="errorOf('newPassword')"
      @blur="touchField('newPassword')"
    >
      <PasswordInput v-bind="field" v-model="newPassword" placeholder="••••••••" />
    </FormField>

    <FormField
      id="confirmPassword"
      v-slot="{ field }"
      :label="t('form.passwordConfirm')"
      required
      :error="errorOf('confirmPassword')"
      @blur="touchField('confirmPassword')"
    >
      <PasswordInput v-bind="field" v-model="confirmPassword" placeholder="••••••••" />
    </FormField>
  </FormSheet>
</template>
