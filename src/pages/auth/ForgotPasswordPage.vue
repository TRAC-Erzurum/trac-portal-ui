<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button'
import { CallSignInput } from '@/components/ui/call-sign-input'
import { FormField } from '@/components/shared'
import AuthLayout from '@/components/layout/AuthLayout.vue'
import AuthHeader from '@/components/layout/AuthHeader.vue'
import Captcha from '@/components/Captcha.vue'
import { api, type ApiError } from '@/lib/api'
import { translateError } from '@/i18n'
import { useFormValidation } from '@/composables'

const { t } = useI18n()
const router = useRouter()

const callSign = ref('')
const captchaToken = ref('')
const captchaRef = ref<InstanceType<typeof Captcha>>()
const isLoading = ref(false)
const isSubmitted = ref(false)

const { validateForm, shouldShowError, getFieldError } = useFormValidation(
  {
    callSign: [
      (value: string) => value.trim() ? true : t('form.validation.required')
    ]
  },
  { callSign }
)

async function handleSubmit() {
  isSubmitted.value = true
  if (!validateForm()) return
  if (captchaRef.value?.isEnabled && !captchaToken.value) return
  
  isLoading.value = true
  
  try {
    await api.post('/auth/password-reset-request', {
      callSign: callSign.value.trim(),
      captchaToken: captchaToken.value || undefined
    })
    toast.success(t('auth.passwordResetRequestSent'))
    router.push('/login')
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
        :title="t('auth.forgotPasswordTitle')"
        :subtitle="t('auth.forgotPasswordSubtitle')"
      />

      <form @submit.prevent="handleSubmit" class="space-y-4">
        <FormField
          id="callSign"
          v-slot="{ field }"
          :label="t('form.callSign')"
          :error="shouldShowError('callSign', isSubmitted) ? getFieldError('callSign') : null"
        >
          <CallSignInput class="h-11" v-bind="field" v-model="callSign" required />
        </FormField>

        <Captcha ref="captchaRef" v-model="captchaToken" />

        <Button type="submit" variant="default" class="w-full h-11" :loading="isLoading">
          {{ t('auth.sendRequest') }}
        </Button>

        <div class="text-center text-sm text-muted-foreground">
          <Button as-child variant="link" class="min-h-11">
            <RouterLink to="/login">{{ t('auth.backToLogin') }}</RouterLink>
          </Button>
        </div>
      </form>
    </div>
  </AuthLayout>
</template>
