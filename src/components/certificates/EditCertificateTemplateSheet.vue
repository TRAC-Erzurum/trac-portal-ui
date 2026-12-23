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

export interface CertificateTemplate {
  id: string
  name: string
  imagePath: string
  elements?: unknown[]
}

const props = defineProps<{
  open: boolean
  branchId: string
  template: CertificateTemplate | null
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  updated: []
}>()

const { t } = useI18n()

const form = useCertificateTemplateForm(() => props.branchId)
const { name, imagePath, elements, isComplete } = form
const isLoading = ref(false)

watch(
  () => [props.open, props.template] as const,
  ([open, template]) => {
    if (open && template) {
      name.value = template.name ?? ''
      imagePath.value = template.imagePath ?? ''
      const mapped = Array.isArray(template.elements)
        ? template.elements.map((el: unknown) => normalizeCertificateTemplateElement(el))
        : []
      const hasSerial = mapped.some(
        (el) => el.type === 'placeholder' && el.placeholderKey === 'certificate_serial'
      )
      elements.value = hasSerial
        ? mapped
        : [...mapped, normalizeCertificateTemplateElement(DEFAULT_SERIAL_ELEMENT)]
    }
  },
  { immediate: true }
)

const handleSubmit = async () => {
  if (!props.template) return
  const payload = form.buildPayload()
  if (!payload) return

  isLoading.value = true
  try {
    await api.patch(
      `/branches/${props.branchId}/certificate-templates/${props.template.id}`,
      payload
    )
    toast.success(t('certificates.updateSuccess'))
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
    :title="t('certificates.edit')"
    :description="t('certificates.editDescription')"
    size="lg"
    :submitting="isLoading"
    :submit-disabled="!isComplete || !template"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <CertificateTemplateFormFields v-if="template" :form="form" :disabled="isLoading" />
  </FormSheet>
</template>
