import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import {
  toCertificateTemplateElementsPayload,
  type CertificateTemplateElement,
} from '@/components/certificates/certificate-template-defaults'
import { MAX_UPLOAD_BYTES } from '@/constants/upload'
import { requiredRule, useFormValidation } from '@/composables'
import { translateError } from '@/i18n'
import { API_BASE } from '@/lib/api'

/**
 * State, image upload and payload shared by the create and edit certificate template sheets.
 * Initial values and the request stay in the sheets.
 */
export function useCertificateTemplateForm(branchId: () => string) {
  const { t } = useI18n()

  const name = ref('')
  const imagePath = ref('')
  const elements = ref<CertificateTemplateElement[]>([])
  const isUploading = ref(false)

  /** Why the last chosen file was refused; shown under the image field. */
  const fileError = ref<string | null>(null)

  const validation = useFormValidation(
    {
      name: [(value) => requiredRule(t('form.validation.required'))(value)],
      imagePath: [
        (value: string) => fileError.value ?? (!!value || t('form.validation.required')),
      ],
    },
    { name, imagePath },
  )

  function refuseFile(message: string) {
    fileError.value = message
    validation.touchField('imagePath')
  }

  const uploadImage = async (e: Event) => {
    const input = e.target as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return
    fileError.value = null
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      refuseFile(t('error.invalidFileType'))
      input.value = ''
      return
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      refuseFile(t('error.fileTooLarge'))
      input.value = ''
      return
    }
    isUploading.value = true
    try {
      const formData = new FormData()
      formData.append('file', file)
      const response = await fetch(
        `${API_BASE}/branches/${branchId()}/certificate-templates/upload`,
        {
          method: 'POST',
          body: formData,
          credentials: 'include',
        }
      )
      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        toast.error(translateError(err.message || 'error.somethingWentWrong'))
        input.value = ''
        return
      }
      const data = await response.json()
      imagePath.value = data.imagePath ?? ''
      validation.clearFieldError('imagePath')
    } catch {
      toast.error(t('error.somethingWentWrong'))
      input.value = ''
    } finally {
      isUploading.value = false
      input.value = ''
    }
  }

  /** Request body, or `null` after showing the field errors of an incomplete form. */
  const buildPayload = () => {
    fileError.value = null
    if (!validation.submitForm()) return null
    return {
      name: name.value.trim(),
      imagePath: imagePath.value,
      elements: toCertificateTemplateElementsPayload(elements.value),
    }
  }

  /** Clears errors when the sheet opens. */
  const resetValidation = () => {
    fileError.value = null
    validation.resetValidation()
  }

  return {
    name,
    imagePath,
    elements,
    isUploading,
    uploadImage,
    buildPayload,
    errorOf: validation.errorOf,
    touchField: validation.touchField,
    resetValidation,
  }
}

export type CertificateTemplateForm = ReturnType<typeof useCertificateTemplateForm>
