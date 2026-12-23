import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormValidation } from '@/composables'
import { isValidCallSignFormat } from '@/lib/callsign'
import { emptyLocation, type LocationValue } from '@/types/location'

export interface BranchFormCallSign {
  id?: string
  callSign: string
  isDefault: boolean
}

export interface BranchFormValues {
  name: string
  type: 'branch' | 'representative'
  location: LocationValue
  address: string
  phone: string
  email: string
  callSigns: BranchFormCallSign[]
}

interface BranchFormOptions {
  /** Headquarters have no editable call signs, so these are not validated. */
  isHeadquarters?: () => boolean
}

/** Shared state and validation of the create and edit branch sheets. Payloads stay in each sheet. */
export function useBranchForm({ isHeadquarters = () => false }: BranchFormOptions = {}) {
  const { t } = useI18n()

  const name = ref('')
  const type = ref<BranchFormValues['type']>('branch')
  const location = ref<LocationValue>(emptyLocation())
  const address = ref('')
  const phone = ref('')
  const email = ref('')
  const callSigns = ref<BranchFormCallSign[]>([])
  const isSubmitted = ref(false)

  const { validateForm, getFieldError, shouldShowError, clearErrors } = useFormValidation(
    {
      name: [
        () => name.value.trim() ? true : t('form.validation.required')
      ],
      callSigns: [
        () => {
          if (isHeadquarters()) return true
          const filledCount = callSigns.value.filter(cs => cs.callSign.trim()).length
          if (filledCount === 0) return true
          return filledCount === callSigns.value.length ? true : t('form.validation.required')
        },
        () => {
          if (isHeadquarters()) return true
          const invalid = callSigns.value.find(cs => cs.callSign.trim() && !isValidCallSignFormat(cs.callSign, { allowSlashes: false }))
          return !invalid ? true : t('error.callSignPlainOnly')
        },
      ],
      email: [
        () => {
          if (!email.value) return true
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
          return emailRegex.test(email.value) ? true : t('form.validation.invalid')
        }
      ]
    },
    { name, email, callSigns }
  )

  const fieldError = (fieldName: string) =>
    computed(() => shouldShowError(fieldName, isSubmitted.value) ? getFieldError(fieldName) : undefined)

  const nameError = fieldError('name')
  const callSignsError = fieldError('callSigns')
  const emailError = fieldError('email')

  /** Marks the form as submitted, so errors become visible, and validates it. */
  function validate(): boolean {
    isSubmitted.value = true
    return validateForm()
  }

  function load(values: BranchFormValues) {
    isSubmitted.value = false
    clearErrors()
    name.value = values.name
    type.value = values.type
    location.value = values.location
    address.value = values.address
    phone.value = values.phone
    email.value = values.email
    callSigns.value = values.callSigns
  }

  function addCallSign() {
    callSigns.value.push({ callSign: '', isDefault: false })
  }

  function removeCallSign(index: number) {
    const item = callSigns.value[index]
    if (!item) return
    const wasDefault = item.isDefault
    callSigns.value.splice(index, 1)
    if (wasDefault) {
      const firstItem = callSigns.value[0]
      if (firstItem) {
        firstItem.isDefault = true
      }
    }
  }

  function setDefaultCallSign(index: number) {
    callSigns.value.forEach((cs, i) => {
      cs.isDefault = i === index
    })
  }

  /** Filled call signs, trimmed, without the row ids. */
  const callSignsPayload = () =>
    callSigns.value
      .map(cs => ({
        callSign: cs.callSign.trim(),
        isDefault: cs.isDefault
      }))
      .filter(cs => cs.callSign)

  return {
    name,
    type,
    location,
    address,
    phone,
    email,
    callSigns,
    nameError,
    callSignsError,
    emailError,
    validate,
    load,
    addCallSign,
    removeCallSign,
    setDefaultCallSign,
    callSignsPayload,
  }
}

export type BranchForm = ReturnType<typeof useBranchForm>
