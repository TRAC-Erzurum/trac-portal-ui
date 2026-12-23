<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button'
import { PasswordInput } from '@/components/ui/password-input'
import { AlertBanner, FormField } from '@/components/shared'
import AuthLayout from '@/components/layout/AuthLayout.vue'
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
      (value: string) => value.length >= 6 ? true : 'Minimum 6 characters'
    ],
    confirmPassword: [
      (value: string) => value.trim() ? true : t('form.validation.required'),
      (value: string) => value === newPassword.value ? true : 'Passwords do not match'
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
    <div class="w-full max-w-sm">
      <div class="text-center mb-8">
        <router-link to="/">
          <img src="/logo-s.svg" alt="TRAC" class="lg:hidden h-12 w-auto mx-auto mb-6" />
        </router-link>
        <h1 class="text-2xl font-bold">{{ t('auth.mustChangePassword') }}</h1>
        <p class="text-muted-foreground mt-1 hidden sm:block">
          {{ t('auth.mustChangePasswordDescription') }}
        </p>
      </div>

      <AlertBanner tone="warning" role="note" class="mb-6" :message="t('auth.temporaryPasswordNotice')" />

      <form @submit.prevent="handleSubmit" class="space-y-4">
        <FormField
          id="currentPassword"
          v-slot="{ field }"
          :label="t('auth.temporaryPassword')"
          :error="shouldShowError('currentPassword', isSubmitted) ? getFieldError('currentPassword') : null"
        >
          <PasswordInput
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
          <PasswordInput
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
          <PasswordInput
            v-bind="field"
            v-model="confirmPassword"
            :placeholder="t('admin.confirmPasswordPlaceholder')"
            required
          />
        </FormField>

        <Button type="submit" class="w-full" :disabled="isLoading">
          {{ isLoading ? t('common.loading') : t('auth.changePassword') }}
        </Button>
      </form>
    </div>
  </AuthLayout>
</template>
