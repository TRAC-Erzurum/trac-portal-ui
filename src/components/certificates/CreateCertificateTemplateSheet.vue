<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FormSheet } from '@/components/shared'
import CertificateTemplateFormFields from '@/components/certificates/CertificateTemplateFormFields.vue'
import {
  DEFAULT_SERIAL_ELEMENT,
  normalizeCertificateTemplateElement,
} from '@/components/certificates/certificate-template-defaults'
import { useCertificateTemplateForm } from '@/components/certificates/useCertificateTemplateForm'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'

const props = defineProps<{
  open: boolean
  branchId: string
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  created: []
}>()

const { t } = useI18n()

const form = useCertificateTemplateForm(() => props.branchId)
const { name, imagePath, elements, isComplete } = form
const isLoading = ref(false)

watch(
  () => props.open,
  (open) => {
    if (open) {
      name.value = ''
      imagePath.value = ''
      elements.value = [normalizeCertificateTemplateElement(DEFAULT_SERIAL_ELEMENT)]
    }
  }
)

const handleSubmit = async () => {
  const payload = form.buildPayload()
  if (!payload) return

  isLoading.value = true
  try {
    await api.post(`/branches/${props.branchId}/certificate-templates`, payload)
    toast.success(t('certificates.createSuccess'))
    emit('created')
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
    :title="t('certificates.create')"
    :description="t('certificates.createDescription')"
    size="lg"
    :submitting="isLoading"
    :submit-disabled="!isComplete"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <CertificateTemplateFormFields :form="form" :disabled="isLoading" />
  </FormSheet>
</template>
