<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button'
import { PasswordInput } from '@/components/ui/password-input'
import { AlertBanner, FormField } from '@/components/shared'
import AuthLayout from '@/components/layout/AuthLayout.vue'
import AuthHeader from '@/components/layout/AuthHeader.vue'
import { useAuthStore } from '@/stores/auth'
import { translateError } from '@/i18n'
import { api } from '@/lib/api'
import type { ApiError } from '@/lib/api'
import { useFormValidation } from '@/composables'

const { t } = useI18n()
const router = useRouter()
const authStore = useAuthStore()

const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const isLoading = ref(false)
const isSubmitted = ref(false)

const { validateForm, shouldShowError, getFieldError } = useFormValidation(
  {
    currentPassword: [
      (value: string) => value.trim() ? true : t('form.validation.required')
    ],
    newPassword: [
      (value: string) => value.trim() ? true : t('form.validation.required'),
      (value: string) => value.length >= 6 ? true : t('admin.passwordTooShort')
    ],
    confirmPassword: [
      (value: string) => value.trim() ? true : t('form.validation.required'),
      (value: string) => value === newPassword.value ? true : t('admin.passwordMismatch')
    ]
  },
  { currentPassword, newPassword, confirmPassword }
)

async function handleSubmit() {
  isSubmitted.value = true
  if (!validateForm()) return
  
  isLoading.value = true
  try {
    await api.post('/user/change-password', {
      currentPassword: currentPassword.value,
      newPassword: newPassword.value,
    })
    
    authStore.clearTemporaryPassword()
    await authStore.checkAuth()
    toast.success(t('auth.passwordChanged'))
    router.push('/dashboard')
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <AuthLayout>
    <div class="w-full">
      <AuthHeader
        :title="t('auth.mustChangePassword')"
        :subtitle="t('auth.mustChangePasswordDescription')"
      />

      <AlertBanner tone="warning" role="note" class="mb-6" :message="t('auth.temporaryPasswordNotice')" />

      <form @submit.prevent="handleSubmit" class="space-y-4">
        <FormField
          id="currentPassword"
          v-slot="{ field }"
          :label="t('auth.temporaryPassword')"
          :error="shouldShowError('currentPassword', isSubmitted) ? getFieldError('currentPassword') : null"
        >
          <PasswordInput class="h-11"
            v-bind="field"
            v-model="currentPassword"
            :placeholder="t('auth.temporaryPasswordPlaceholder')"
            required
          />
        </FormField>

        <FormField
          id="newPassword"
          v-slot="{ field }"
          :label="t('admin.newPassword')"
          :error="shouldShowError('newPassword', isSubmitted) ? getFieldError('newPassword') : null"
        >
          <PasswordInput class="h-11"
            v-bind="field"
            v-model="newPassword"
            :placeholder="t('admin.newPasswordPlaceholder')"
            required
          />
        </FormField>

        <FormField
          id="confirmPassword"
          v-slot="{ field }"
          :label="t('admin.confirmPassword')"
          :error="shouldShowError('confirmPassword', isSubmitted) ? getFieldError('confirmPassword') : null"
        >
          <PasswordInput class="h-11"
            v-bind="field"
            v-model="confirmPassword"
            :placeholder="t('admin.confirmPasswordPlaceholder')"
            required
          />
        </FormField>

        <Button type="submit" variant="default" class="w-full h-11" :loading="isLoading">
          {{ t('auth.changePassword') }}
        </Button>
      </form>
    </div>
  </AuthLayout>
</template>
