<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FormField, FormSheet } from '@/components/shared'
import { useFormValidation } from '@/composables'
import { Input } from '@/components/ui/input'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'

interface Props {
  userId: string
  callSign: string
}

const props = defineProps<Props>()

const open = defineModel<boolean>('open', { default: false })

const { t } = useI18n()

const newPassword = ref('')
const confirmPassword = ref('')
const isResetting = ref(false)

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

watch(open, (isOpen) => {
  if (isOpen) {
    newPassword.value = ''
    confirmPassword.value = ''
    resetValidation()
  }
})

const handleSubmit = async () => {
  if (!submitForm()) return
  
  isResetting.value = true
  try {
    await api.post(`/user/${props.userId}/reset-password`, { newPassword: newPassword.value })
    toast.success(t('admin.passwordReset'))
    open.value = false
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isResetting.value = false
  }
}
</script>

<template>
  <FormSheet
    v-model:open="open"
    size="sm"
    :title="t('admin.resetPassword')"
    :description="t('admin.resetPasswordDescription', { callSign })"
    :submit-label="t('admin.resetPassword')"
    :submitting="isResetting"
    @submit="handleSubmit"
  >
    <!-- Enter does not submit: setting someone else's password takes an explicit button press. -->
    <FormField
      id="newPassword"
      v-slot="{ field }"
      :label="t('admin.newPassword')"
      required
      :error="errorOf('newPassword')"
      @blur="touchField('newPassword')"
    >
      <Input
        v-bind="field"
        v-model="newPassword"
        type="password"
        :placeholder="t('admin.newPasswordPlaceholder')"
        @keydown.enter.prevent
      />
    </FormField>

    <FormField
      id="confirmPassword"
      v-slot="{ field }"
      :label="t('admin.confirmPassword')"
      required
      :error="errorOf('confirmPassword')"
      @blur="touchField('confirmPassword')"
    >
      <Input
        v-bind="field"
        v-model="confirmPassword"
        type="password"
        :placeholder="t('admin.confirmPasswordPlaceholder')"
        @keydown.enter.prevent
      />
    </FormField>
  </FormSheet>
</template>
