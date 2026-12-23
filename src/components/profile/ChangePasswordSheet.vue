<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FormField, FormSheet } from '@/components/shared'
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

const canSubmit = computed(() => {
  return newPassword.value.length >= 6 && newPassword.value === confirmPassword.value
})

function resetForm() {
  currentPassword.value = ''
  newPassword.value = ''
  confirmPassword.value = ''
}

function handleOpenChange(isOpen: boolean) {
  if (!isOpen) resetForm()
  emit('update:open', isOpen)
}

async function handleSubmit() {
  if (!canSubmit.value) return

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
    :title="t('profile.changePassword')"
    :description="t('profile.changePasswordDesc')"
    :submit-label="t('profile.changePassword')"
    :submitting-label="t('common.loading')"
    :submitting="isLoading"
    :submit-disabled="!canSubmit"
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

    <FormField id="newPassword" v-slot="{ field }" :label="t('profile.newPassword')">
      <PasswordInput v-bind="field" v-model="newPassword" placeholder="••••••••" />
    </FormField>

    <FormField id="confirmPassword" v-slot="{ field }" :label="t('form.passwordConfirm')">
      <PasswordInput v-bind="field" v-model="confirmPassword" placeholder="••••••••" />
    </FormField>
  </FormSheet>
</template>
