<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FormField, FormSheet } from '@/components/shared'
import { Input } from '@/components/ui/input'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'

interface UserProfile {
  fullName?: string
  profession?: string | null
  birthDate?: string | null
  idNumber?: string | null
}

const props = defineProps<{
  open: boolean
  initialProfile?: UserProfile | null
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'updated': []
}>()

const { t } = useI18n()
const fullName = ref('')
const profession = ref('')
const birthDate = ref('')
const idNumber = ref('')
const isLoading = ref(false)

watch(() => props.open, (isOpen) => {
  if (isOpen && props.initialProfile) {
    fullName.value = props.initialProfile.fullName || ''
    profession.value = props.initialProfile.profession || ''
    const bDate = props.initialProfile.birthDate
    if (bDate) {
      const splitDate = bDate.split('T')[0]
      if (splitDate) {
        birthDate.value = splitDate
      } else {
        birthDate.value = ''
      }
    } else {
      birthDate.value = ''
    }
    idNumber.value = props.initialProfile.idNumber || ''
  }
})

async function handleSubmit() {
  isLoading.value = true
  try {
    const payload = {
      fullName: fullName.value || null,
      profession: profession.value || null,
      birthDate: birthDate.value || null,
      idNumber: idNumber.value || null,
    }

    await api.patch('/user', payload)
    toast.success(t('profile.profileUpdated'))
    emit('updated')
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
    :title="t('account.personalInfo')"
    :description="t('profile.editPersonalDesc')"
    size="xl"
    body-class="space-y-6"
    :submitting="isLoading"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <FormField v-slot="{ field }" :label="t('form.fullName')">
      <Input v-bind="field" v-model="fullName" />
    </FormField>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <FormField v-slot="{ field }" :label="t('account.profession')">
        <Input v-bind="field" v-model="profession" />
      </FormField>
      <FormField v-slot="{ field }" :label="t('account.birthDate')">
        <Input v-bind="field" v-model="birthDate" type="date" class="w-full h-10 block" />
      </FormField>
    </div>
    <FormField v-slot="{ field }" :label="t('account.idNumber')">
      <Input
        v-bind="field"
        v-model="idNumber"
        maxlength="11"
        inputmode="numeric"
        placeholder="12345678901"
        @input="idNumber = ($event.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 11)"
      />
    </FormField>
  </FormSheet>
</template>
