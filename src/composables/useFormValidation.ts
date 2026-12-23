import { ref, computed, watch, nextTick, type Ref } from 'vue'

const FOCUSABLE = 'input:not([type="hidden"]), textarea, select, button, [tabindex]:not([tabindex="-1"])'

/** Focus the control of the first invalid `FormField` (marked `data-invalid`) inside `root`. */
export function focusFirstInvalid(root?: HTMLElement | null) {
  const scope: ParentNode = root ?? document
  const fieldEl = scope.querySelector<HTMLElement>('[data-slot="form-field"][data-invalid]')
  if (!fieldEl) return
  const control =
    fieldEl.querySelector<HTMLElement>('[aria-invalid="true"]') ??
    fieldEl.querySelector<HTMLElement>(FOCUSABLE)
  ;(control ?? fieldEl).focus()
  fieldEl.scrollIntoView({ block: 'nearest' })
}

export type ValidationRule<T = any> = (value: T) => string | true

/** Rule that fails on an empty value: blank string, `null`, `undefined` or an empty array. */
export function requiredRule(message: string): ValidationRule {
  return (value) => {
    if (typeof value === 'string') return value.trim().length > 0 || message
    if (Array.isArray(value)) return value.length > 0 || message
    return (value !== null && value !== undefined) || message
  }
}

export interface FieldValidator {
  [fieldName: string]: ValidationRule[]
}

export interface FieldErrors {
  [fieldName: string]: string | undefined
}

export function useFormValidation(
  validators: FieldValidator,
  fieldsMap?: Record<string, Ref<any>>
) {
  const fieldErrors = ref<FieldErrors>({})
  const touched = ref<Set<string>>(new Set())

  /**
   * Validate a single field with provided value
   */
  const validateField = (fieldName: string, value?: any): string | undefined => {
    const fieldValue = value !== undefined ? value : (fieldsMap?.[fieldName]?.value)
    const rules = validators[fieldName] || []
    
    for (const rule of rules) {
      const result = rule(fieldValue)
      if (result !== true) {
        return result
      }
    }
    
    return undefined
  }

  /**
   * Validate all fields
   */
  const validateForm = (): boolean => {
    const errors: FieldErrors = {}
    let hasErrors = false

    for (const fieldName of Object.keys(validators)) {
      const error = validateField(fieldName)
      if (error) {
        errors[fieldName] = error
        hasErrors = true
      }
    }

    fieldErrors.value = errors
    return !hasErrors
  }

  /**
   * Get error for a specific field
   */
  const getFieldError = (fieldName: string): string | undefined => {
    return fieldErrors.value[fieldName]
  }

  /**
   * Check if a field has error
   */
  const hasError = (fieldName: string): boolean => {
    return Boolean(fieldErrors.value[fieldName])
  }

  /**
   * Mark a field as touched and validate it. Call it when the field loses focus:
   * `<FormField @blur="touchField('name')">`.
   */
  const touchField = (fieldName: string) => {
    touched.value.add(fieldName)
    if (validators[fieldName]) {
      fieldErrors.value[fieldName] = validateField(fieldName)
    }
  }

  /**
   * Check if a field is touched
   */
  const isTouched = (fieldName: string): boolean => {
    return touched.value.has(fieldName)
  }

  /**
   * Clear error for a specific field
   */
  const clearFieldError = (fieldName: string) => {
    fieldErrors.value[fieldName] = undefined
  }

  /**
   * Clear all errors
   */
  const clearErrors = () => {
    fieldErrors.value = {}
  }

  /**
   * Reset touched fields
   */
  const resetTouched = () => {
    touched.value.clear()
  }

  /**
   * Check if form has any errors
   */
  const hasErrors = computed(() => {
    return Object.values(fieldErrors.value).some(error => error !== undefined)
  })

  /**
   * Check if a field should show error (touched or submitted)
   */
  const shouldShowError = (fieldName: string, isSubmitted: boolean = false): boolean => {
    return (isTouched(fieldName) || isSubmitted) && hasError(fieldName)
  }

  /**
   * Setup watchers for all fields to auto-clear errors when they change
   */
  const setupFieldWatchers = () => {
    if (!fieldsMap) return
    
    for (const [fieldName, fieldRef] of Object.entries(fieldsMap)) {
      watch(
        () => fieldRef.value,
        () => {
          if (fieldErrors.value[fieldName]) {
            clearFieldError(fieldName)
          }
        }
      )
    }
  }

  // Setup field watchers immediately
  setupFieldWatchers()

  /** True after the first `submitForm()`: from then on every error shows. */
  const submitted = ref(false)

  /** The error to show for a field: after it lost focus once, or after a submit. */
  const errorOf = (fieldName: string): string | undefined =>
    shouldShowError(fieldName, submitted.value) ? getFieldError(fieldName) : undefined

  /**
   * Validate every field on submit. When the form is invalid, all errors show and focus
   * moves to the first invalid `FormField` inside `root` (default: the whole document).
   */
  const submitForm = (root?: HTMLElement | null): boolean => {
    submitted.value = true
    const valid = validateForm()
    if (!valid) void nextTick(() => focusFirstInvalid(root))
    return valid
  }

  /** Forget errors, touched fields and the submitted state, e.g. when the form reopens. */
  const resetValidation = () => {
    clearErrors()
    resetTouched()
    submitted.value = false
  }

  return {
    submitted,
    errorOf,
    submitForm,
    resetValidation,
    fieldErrors,
    touched,
    validateField,
    validateForm,
    getFieldError,
    hasError,
    hasErrors,
    touchField,
    isTouched,
    clearFieldError,
    clearErrors,
    resetTouched,
    shouldShowError,
  }
}
