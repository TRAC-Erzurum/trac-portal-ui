import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { api } from '@/lib/api'
import { readFileAsDataUrl } from '@/lib/utils'
import { MAX_UPLOAD_BYTES } from '@/constants/upload'

export const MAX_EQUIPMENT_PHOTOS = 5

const VALID_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export interface EquipmentPropertyDefinition {
  id: string
  categoryId: string
  name: string
  type: 'enum' | 'multi_select' | 'number' | 'number_array' | 'string' | 'boolean' | 'date'
  isRequired: boolean
  sortOrder: number
  enumValues?: string[] | null
  numberArrayMaxLength?: number | null
  minValue?: number | null
  maxValue?: number | null
}

export interface EquipmentPropertyValue {
  propertyDefinitionId: string
  value: any
}

export interface EquipmentCategoryNode {
  id: string
  name: string
  parentId: string | null
  children?: EquipmentCategoryNode[]
}

export interface EquipmentStatusOption {
  id: string
  name: string
  color: string | null
  isDefault?: boolean
}

export interface EquipmentPhoto {
  id: string
  filePath: string
  sortOrder: number
}

/**
 * State and requests shared by `CreateEquipmentSheet` and `EditEquipmentSheet`.
 * Each sheet builds its own payload and handles its own relations.
 */
export function useEquipmentForm() {
  const { t } = useI18n()

  const categories = ref<EquipmentCategoryNode[]>([])
  const statuses = ref<EquipmentStatusOption[]>([])
  const effectiveProperties = ref<EquipmentPropertyDefinition[]>([])

  const categoryId = ref<string | undefined>(undefined)
  const statusId = ref<string | undefined>(undefined)
  const label = ref('')
  const note = ref('')
  const quantity = ref(1)
  const isVisible = ref(true)
  const propertyValues = ref<EquipmentPropertyValue[]>([])
  const photoFiles = ref<File[]>([])
  const photoPreviewUrls = ref<string[]>([])

  async function fetchCategories() {
    try {
      categories.value = await api.get<EquipmentCategoryNode[]>('/equipment-categories')
    } catch {
      categories.value = []
    }
  }

  async function fetchStatuses() {
    try {
      statuses.value = await api.get<EquipmentStatusOption[]>('/equipment-statuses')
    } catch {
      statuses.value = []
    }
  }

  async function fetchEffectiveProperties(id: string) {
    try {
      const category = await api.get<{ effectiveProperties?: EquipmentPropertyDefinition[] }>(
        `/equipment-categories/${id}`,
      )
      effectiveProperties.value = category.effectiveProperties || []
    } catch {
      effectiveProperties.value = []
    }
  }

  /** Adds valid files up to the photo limit. `storedCount`: photos already saved on the equipment. */
  async function addPhotos(files: File[], storedCount = 0) {
    const newFiles: File[] = []
    for (const file of files) {
      if (!VALID_PHOTO_TYPES.includes(file.type)) {
        toast.error(t('error.invalidFileType'))
        continue
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        toast.error(t('error.fileTooLarge'))
        continue
      }
      newFiles.push(file)
    }

    const limit = Math.max(MAX_EQUIPMENT_PHOTOS - storedCount, photoFiles.value.length)
    const combined = [...photoFiles.value, ...newFiles]
    if (combined.length + storedCount > MAX_EQUIPMENT_PHOTOS) {
      toast.error(t('inventory.maxPhotosReached'))
    }
    photoFiles.value = combined.slice(0, limit)
    photoPreviewUrls.value = await Promise.all(photoFiles.value.map(readFileAsDataUrl))
  }

  function removePhoto(index: number) {
    photoFiles.value = photoFiles.value.filter((_, i) => i !== index)
    photoPreviewUrls.value = photoPreviewUrls.value.filter((_, i) => i !== index)
  }

  function clearPhotos() {
    photoFiles.value = []
    photoPreviewUrls.value = []
  }

  async function uploadPhotos(equipmentId: string) {
    if (photoFiles.value.length === 0) return
    const formData = new FormData()
    for (const file of photoFiles.value) {
      formData.append('photos', file)
    }
    await api.post(`/equipment/${equipmentId}/photos`, formData)
  }

  /** Property values as both endpoints expect them: only the filled ones. */
  function filledPropertyValues() {
    return propertyValues.value.filter((pv) => pv.value != null)
  }

  return {
    categories,
    statuses,
    effectiveProperties,
    categoryId,
    statusId,
    label,
    note,
    quantity,
    isVisible,
    propertyValues,
    photoFiles,
    photoPreviewUrls,
    fetchCategories,
    fetchStatuses,
    fetchEffectiveProperties,
    addPhotos,
    removePhoto,
    clearPhotos,
    uploadPhotos,
    filledPropertyValues,
  }
}
