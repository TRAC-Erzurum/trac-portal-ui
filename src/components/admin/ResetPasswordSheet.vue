<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FormField, FormSheet } from '@/components/shared'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'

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

watch(open, (isOpen) => {
  if (isOpen) {
    newPassword.value = ''
    confirmPassword.value = ''
  }
})

const handleSubmit = async () => {
  if (newPassword.value.length < 6) {
    toast.error(t('admin.passwordTooShort'))
    return
  }
  
  if (newPassword.value !== confirmPassword.value) {
    toast.error(t('admin.passwordMismatch'))
    return
  }
  
  isResetting.value = true
  try {
    await api.post(`/user/${props.userId}/reset-password`, { newPassword: newPassword.value })
    toast.success(t('admin.passwordReset'))
    open.value = false
  } catch (error) {
    console.error('Failed to reset password:', error)
    toast.error(t('error.serverError'))
  } finally {
    isResetting.value = false
  }
}
</script>

<template>
  <FormSheet
    v-model:open="open"
    :title="t('admin.resetPassword')"
    :description="t('admin.resetPasswordDescription', { callSign })"
    :submit-label="t('admin.resetPassword')"
    :submitting-label="t('common.loading')"
    :submitting="isResetting"
    :submit-disabled="!newPassword || !confirmPassword"
    @submit="handleSubmit"
  >
    <!-- Enter does not submit: setting someone else's password takes an explicit button press. -->
    <FormField id="newPassword" v-slot="{ field }" :label="t('admin.newPassword')">
      <Input
        v-bind="field"
        v-model="newPassword"
        type="password"
        :placeholder="t('admin.newPasswordPlaceholder')"
        @keydown.enter.prevent
      />
    </FormField>

    <FormField id="confirmPassword" v-slot="{ field }" :label="t('admin.confirmPassword')">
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
