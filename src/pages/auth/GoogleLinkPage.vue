<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import AuthLayout from '@/components/layout/AuthLayout.vue'
import Captcha from '@/components/Captcha.vue'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { PasswordInput } from '@/components/ui/password-input'
import { FormField, SectionHeader } from '@/components/shared'
import { useAuthStore } from '@/stores/auth'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'

/**
 * One-time step after a Google sign-in matched an account that has a password
 * but no Google identity yet. The API keeps the pending sign-in in an httpOnly
 * cookie; this page only chooses how to finish it.
 */
const { t } = useI18n()
const router = useRouter()
const authStore = useAuthStore()

const email = ref<string | null>(null)

const currentPassword = ref('')
const captchaToken = ref('')
const captchaRef = ref<InstanceType<typeof Captcha>>()
const confirmSubmitted = ref(false)

const newPassword = ref('')
const confirmPassword = ref('')
const newSubmitted = ref(false)

const isLoading = ref(false)

onMounted(async () => {
  try {
    const link = await api.get<{ email: string }>('/auth/google-link')
    email.value = link.email
  } catch {
    toast.error(t('auth.googleLinkExpired'))
    router.replace({ name: 'login' })
  }
})

function currentPasswordError(): string | null {
  return currentPassword.value ? null : t('form.validation.required')
}

function newPasswordError(): string | null {
  if (!newPassword.value.trim()) return t('form.validation.required')
  if (newPassword.value.length < 6) return t('admin.passwordTooShort')
  return null
}

function confirmPasswordError(): string | null {
  if (!confirmPassword.value) return t('form.validation.required')
  if (confirmPassword.value !== newPassword.value) return t('admin.passwordMismatch')
  return null
}

async function finish(response: { isTemporaryPassword?: boolean }) {
  authStore.isTemporaryPassword = response.isTemporaryPassword || false
  await authStore.checkAuth()
  if (authStore.isTemporaryPassword) {
    router.push({ name: 'force-change-password' })
  } else {
    toast.success(t('auth.loginSuccess'))
    router.push('/dashboard')
  }
}

function handleFailure(e: unknown) {
  const error = e as ApiError
  if (error.statusCode === 404) {
    toast.error(t('auth.googleLinkExpired'))
    router.replace({ name: 'login' })
    return
  }
  toast.error(translateError(error.message))
}

async function confirmCurrentPassword() {
  confirmSubmitted.value = true
  if (currentPasswordError()) return
  if (captchaRef.value?.isEnabled && !captchaToken.value) {
    toast.error(t('error.pleaseWaitForCaptcha'))
    return
  }

  isLoading.value = true
  try {
    const response = await api.post<{ isTemporaryPassword?: boolean }>(
      '/auth/google-link/confirm-password',
      { password: currentPassword.value, captchaToken: captchaToken.value || undefined },
    )
    await finish(response)
  } catch (e) {
    handleFailure(e)
  } finally {
    isLoading.value = false
  }
}

async function setNewPassword() {
  newSubmitted.value = true
  if (newPasswordError() || confirmPasswordError()) return

  isLoading.value = true
  try {
    const response = await api.post<{ isTemporaryPassword?: boolean }>(
      '/auth/google-link/set-password',
      { newPassword: newPassword.value },
    )
    await finish(response)
  } catch (e) {
    handleFailure(e)
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <AuthLayout>
    <div class="w-full max-w-sm my-8">
      <div class="text-center mb-8">
        <router-link to="/">
          <img src="/logo-s.svg" alt="TRAC" class="lg:hidden h-12 w-auto mx-auto mb-6" />
        </router-link>
        <h1 class="text-2xl font-bold">{{ t('auth.googleLinkTitle') }}</h1>
        <p v-if="email" class="text-muted-foreground mt-1 text-sm break-words">
          {{ t('auth.googleLinkSubtitle', { email }) }}
        </p>
      </div>

      <template v-if="email">
        <form class="space-y-4" @submit.prevent="confirmCurrentPassword">
          <div class="space-y-1">
            <SectionHeader as="h2" size="sm" :title="t('auth.googleLinkConfirmTitle')" class="mb-0" />
            <p class="text-sm text-muted-foreground">{{ t('auth.googleLinkConfirmDescription') }}</p>
          </div>
          <FormField
            id="currentPassword"
            v-slot="{ field }"
            :label="t('form.password')"
            :error="confirmSubmitted ? currentPasswordError() : null"
          >
            <PasswordInput v-bind="field" v-model="currentPassword" />
          </FormField>

          <Captcha ref="captchaRef" v-model="captchaToken" />

          <Button type="submit" variant="default" class="w-full" :loading="isLoading">
            {{ t('auth.googleLinkConfirmSubmit') }}
          </Button>
        </form>

        <div class="relative my-6 flex items-center">
          <div class="flex-1 border-t"></div>
          <span class="px-4 text-sm text-muted-foreground">{{ t('auth.or') }}</span>
          <div class="flex-1 border-t"></div>
        </div>

        <form class="space-y-4" @submit.prevent="setNewPassword">
          <div class="space-y-1">
            <SectionHeader as="h2" size="sm" :title="t('auth.googleLinkNewTitle')" class="mb-0" />
            <p class="text-sm text-muted-foreground">{{ t('auth.googleLinkNewDescription') }}</p>
          </div>
          <FormField
            id="newPassword"
            v-slot="{ field }"
            :label="t('admin.newPassword')"
            :error="newSubmitted ? newPasswordError() : null"
          >
            <PasswordInput
              v-bind="field"
              v-model="newPassword"
              :placeholder="t('admin.newPasswordPlaceholder')"
            />
          </FormField>
          <FormField
            id="confirmPassword"
            v-slot="{ field }"
            :label="t('admin.confirmPassword')"
            :error="newSubmitted ? confirmPasswordError() : null"
          >
            <PasswordInput
              v-bind="field"
              v-model="confirmPassword"
              :placeholder="t('admin.confirmPasswordPlaceholder')"
            />
          </FormField>

          <Button type="submit" variant="outline" class="w-full" :disabled="isLoading">
            {{ t('auth.googleLinkNewSubmit') }}
          </Button>
        </form>
      </template>

      <div v-else role="status" class="space-y-4">
        <span class="sr-only">{{ t('common.loading') }}</span>
        <Skeleton class="h-9 w-full" />
        <Skeleton class="h-9 w-full" />
        <Skeleton class="h-9 w-full" />
      </div>
    </div>
  </AuthLayout>
</template>
