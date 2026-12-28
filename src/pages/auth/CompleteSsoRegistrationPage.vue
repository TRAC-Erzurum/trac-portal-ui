<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import AuthLayout from '@/components/layout/AuthLayout.vue'
import AuthHeader from '@/components/layout/AuthHeader.vue'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { CallSignInput } from '@/components/ui/call-sign-input'
import { FormField } from '@/components/shared'
import { useAuthStore } from '@/stores/auth'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { useFormValidation } from '@/composables'
import { isValidCallSignFormat } from '@/lib/callsign'

const { t } = useI18n()
const router = useRouter()
const authStore = useAuthStore()

const pending = ref<{ email: string; fullName: string; picture: string | null } | null>(null)
const callSign = ref('')
const fullName = ref('')
const privacyAccepted = ref(false)
const isLoading = ref(false)
const isSubmitted = ref(false)

const { validateForm, shouldShowError, getFieldError } = useFormValidation(
  {
    callSign: [
      (value: string) => value.trim() ? true : t('form.validation.required'),
      (value: string) =>
        isValidCallSignFormat(value, { allowSlashes: false })
          ? true
          : t('error.callSignPlainOnly'),
    ],
    privacyAccepted: [
      (value: boolean) => value ? true : t('form.validation.required'),
    ],
  },
  {
    callSign,
    privacyAccepted,
  }
)

onMounted(async () => {
  try {
    pending.value = await api.get<{ email: string; fullName: string; picture: string | null }>(
      '/auth/pending-sso'
    )
    fullName.value = pending.value?.fullName ?? ''
  } catch {
    router.replace({ name: 'login' })
  }
})

async function handleSubmit() {
  isSubmitted.value = true
  if (!validateForm()) return

  isLoading.value = true
  try {
    await api.post('/auth/complete-sso-registration', {
      callSign: callSign.value.trim(),
      privacyAccepted: privacyAccepted.value,
      fullName: (fullName.value || '').trim() || undefined,
    })
    await authStore.checkAuth()
    toast.success(t('auth.registerSuccess'))
    router.push('/dashboard')
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <AuthLayout>
    <div class="w-full">
      <AuthHeader
        :title="t('auth.completeSsoTitle')"
        :subtitle="t('auth.completeSsoSubtitle')"
      />

      <form
        v-if="pending"
        @submit.prevent="handleSubmit"
        class="space-y-4"
      >
        <FormField id="email" v-slot="{ field }" :label="t('form.email')">
          <Input class="h-11"
            v-bind="field"
            :model-value="pending.email"
            type="email"
            readonly
          />
        </FormField>

        <FormField id="fullName" v-slot="{ field }" :label="t('form.fullName')">
          <Input class="h-11" v-bind="field" v-model="fullName" type="text" />
        </FormField>

        <FormField
          id="callSign"
          v-slot="{ field }"
          :label="t('form.callSign')"
          required
          :error="shouldShowError('callSign', isSubmitted) ? getFieldError('callSign') : null"
        >
          <CallSignInput class="h-11" v-bind="field" v-model="callSign" required />
        </FormField>

        <FormField
          id="privacy"
          v-slot="{ field }"
          :error="shouldShowError('privacyAccepted', isSubmitted) ? getFieldError('privacyAccepted') : null"
        >
          <div class="flex min-h-11 items-start gap-2">
            <Checkbox
              v-bind="field"
              :model-value="privacyAccepted"
              class="mt-0.5"
              @update:model-value="privacyAccepted = $event === true"
            />
            <label for="privacy" class="text-sm cursor-pointer select-none">
              {{ t('auth.privacyConsentCheckboxPrefix') }}
              <router-link to="/privacy" target="_blank" class="text-primary hover:underline" @click.stop>
                {{ t('auth.privacyLink') }}
              </router-link>
              {{ t('auth.privacyConsentCheckboxSuffix') }}
            </label>
          </div>
        </FormField>

        <Button
          type="submit"
          variant="default"
          class="w-full h-11"
          :loading="isLoading"
        >
          {{ t('auth.completeSsoSubmit') }}
        </Button>

        <p class="text-center text-xs">
          <router-link to="/licenses" target="_blank" class="text-primary hover:underline">{{ t('licenses.title') }}</router-link>
        </p>
      </form>

      <div v-else role="status" class="space-y-4">
        <span class="sr-only">{{ t('common.loading') }}</span>
        <Skeleton class="h-9 w-full" />
        <Skeleton class="h-9 w-full" />
        <Skeleton class="h-9 w-full" />
      </div>
    </div>
  </AuthLayout>
</template>
