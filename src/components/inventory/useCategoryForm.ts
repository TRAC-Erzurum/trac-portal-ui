import { onScopeDispose, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { requiredRule, useFormValidation } from '@/composables'
import { api } from '@/lib/api'

/** Sentinel for "no parent category"; SelectItem cannot use value="" */
export const NO_PARENT_VALUE = '__none__'

/** A property in the form. Saved properties have `id`; ones added in the form have `tempId`. */
export interface CategoryPropertyDraft {
  id?: string
  tempId?: string
  name: string
  type: string
  isRequired: boolean
  sortOrder: number
  enumValues: string[] | null
  numberArrayMaxLength: number | null
  minValue: number | null
  maxValue: number | null
}

/** State shared by `CreateCategorySheet` and `EditCategorySheet`. Each sheet builds its own payload. */
export function useCategoryForm() {
  const name = ref('')
  const parentId = ref<string>(NO_PARENT_VALUE)
  const sortOrder = ref(0)
  const properties = ref<CategoryPropertyDraft[]>([])
  const photoFile = ref<File | null>(null)
  const photoPreview = ref<string | null>(null)

  const { t } = useI18n()
  const validation = useFormValidation(
    { name: [(value) => requiredRule(t('form.validation.required'))(value)] },
    { name },
  )

  function revokePreview() {
    if (photoPreview.value) {
      URL.revokeObjectURL(photoPreview.value)
      photoPreview.value = null
    }
  }

  function clearPhoto() {
    photoFile.value = null
    revokePreview()
  }

  function selectPhoto(file: File) {
    clearPhoto()
    photoFile.value = file
    photoPreview.value = URL.createObjectURL(file)
  }

  async function uploadPhoto(categoryId: string) {
    if (!photoFile.value) return
    const formData = new FormData()
    formData.append('file', photoFile.value)
    await api.post(`/equipment-categories/${categoryId}/upload`, formData)
  }

  function toPropertyDefinitions() {
    return properties.value.map((p) => ({
      name: p.name,
      type: p.type,
      isRequired: p.isRequired,
      sortOrder: p.sortOrder,
      enumValues: p.enumValues ?? undefined,
      numberArrayMaxLength: p.numberArrayMaxLength ?? undefined,
      minValue: p.minValue ?? undefined,
      maxValue: p.maxValue ?? undefined,
      ...(p.id ? { id: p.id } : {}),
    }))
  }

  // Keeps `photoFile`: a save that is still running after unmount must upload it.
  onScopeDispose(revokePreview)

  return {
    name,
    parentId,
    sortOrder,
    properties,
    photoFile,
    photoPreview,
    selectPhoto,
    clearPhoto,
    uploadPhoto,
    toPropertyDefinitions,
    validation,
  }
}
