<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import CategoryFormFields from '@/components/inventory/CategoryFormFields.vue'
import {
  NO_PARENT_VALUE,
  useCategoryForm,
  type CategoryPropertyDraft,
} from '@/components/inventory/useCategoryForm'
import { FormSheet } from '@/components/shared'
import { getUploadedFileUrl } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { flattenCategoriesWithLevel } from '@/lib/category-utils'

interface Category {
  id: string
  name: string
  parentId: string | null
  photoPath: string | null
  sortOrder: number
  children: Category[]
  propertyDefinitions: (CategoryPropertyDraft & { id: string })[]
  equipmentCount?: number
}

const props = defineProps<{
  open: boolean
  category: Category
  categories: Category[]
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  updated: []
}>()

const { t } = useI18n()

const {
  name,
  parentId,
  sortOrder,
  properties,
  photoPreview,
  selectPhoto,
  clearPhoto,
  uploadPhoto,
  toPropertyDefinitions,
  validation,
} = useCategoryForm()
/** The stored photo was removed in the form; sent with the PATCH on save. */
const removeStoredPhoto = ref(false)
const isSaving = ref(false)

const photoUrl = computed(() => {
  if (photoPreview.value) return photoPreview.value
  if (removeStoredPhoto.value || !props.category.photoPath) return null
  return getUploadedFileUrl(props.category.photoPath) || null
})

function findCategoryInTree(cats: Category[], id: string): Category | null {
  for (const c of cats) {
    if (c.id === id) return c
    const found = findCategoryInTree(c.children || [], id)
    if (found) return found
  }
  return null
}

function collectSelfAndDescendantIds(cat: Category): string[] {
  return [cat.id, ...(cat.children || []).flatMap((c) => collectSelfAndDescendantIds(c))]
}

/** The category itself and its descendants cannot be its parent. */
const parentOptions = computed(() => {
  const withLevel = flattenCategoriesWithLevel(props.categories)
  const cat = findCategoryInTree(props.categories, props.category.id)
  if (!cat) return withLevel
  const excludeIds = new Set(collectSelfAndDescendantIds(cat))
  return withLevel.filter((item) => !excludeIds.has(item.category.id))
})

function initForm() {
  name.value = props.category.name
  parentId.value = props.category.parentId ?? NO_PARENT_VALUE
  sortOrder.value = props.category.sortOrder
  properties.value = (props.category.propertyDefinitions || []).map((p) => ({ ...p }))
  clearPhoto()
  removeStoredPhoto.value = false
  validation.resetValidation()
}

watch(
  () => [props.open, props.category] as const,
  () => {
    if (props.open) initForm()
  },
  { deep: true, immediate: true },
)

function removePhoto() {
  clearPhoto()
  removeStoredPhoto.value = true
}

async function handleSave() {
  if (isSaving.value || !validation.submitForm()) return

  isSaving.value = true
  try {
    await api.patch(`/equipment-categories/${props.category.id}`, {
      name: name.value.trim(),
      parentId: parentId.value === NO_PARENT_VALUE ? null : parentId.value,
      sortOrder: sortOrder.value,
      propertyDefinitions: toPropertyDefinitions(),
      ...(removeStoredPhoto.value ? { photoPath: null } : {}),
    })
    await uploadPhoto(props.category.id)

    toast.success(t('inventory.categoryUpdated'))
    emit('updated')
    emit('update:open', false)
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    isSaving.value = false
  }
}
</script>

<template>
  <FormSheet
    :open="open"
    :title="t('inventory.editCategory')"
    :description="category.name"
    size="lg"
    novalidate
    :submitting="isSaving"
    @update:open="emit('update:open', $event)"
    @submit="handleSave"
  >
    <CategoryFormFields
      v-model:name="name"
      v-model:parent-id="parentId"
      v-model:sort-order="sortOrder"
      v-model:properties="properties"
      :parent-options="parentOptions"
      :photo-url="photoUrl"
      @photo-selected="selectPhoto"
      @photo-removed="removePhoto"
      :name-error="validation.errorOf('name')"
      @name-blur="validation.touchField('name')"
    />
  </FormSheet>
</template>
