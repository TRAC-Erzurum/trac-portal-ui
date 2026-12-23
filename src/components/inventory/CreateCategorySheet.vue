<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import CategoryFormFields from '@/components/inventory/CategoryFormFields.vue'
import { NO_PARENT_VALUE, useCategoryForm } from '@/components/inventory/useCategoryForm'
import { FormSheet } from '@/components/shared'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { flattenCategoriesWithLevel } from '@/lib/category-utils'

interface Category {
  id: string
  name: string
  parentId: string | null
  sortOrder?: number
  children: Category[]
  [key: string]: unknown
}

const props = defineProps<{
  open: boolean
  categories: Category[]
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  created: []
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
const isSaving = ref(false)

const parentOptions = computed(() => flattenCategoriesWithLevel(props.categories))

function getNextSortOrder(): number {
  if (parentOptions.value.length === 0) return 0
  return Math.max(...parentOptions.value.map((item) => item.category.sortOrder ?? 0)) + 1
}

async function handleSave() {
  if (isSaving.value || !validation.submitForm()) return

  isSaving.value = true
  try {
    const payload: Record<string, unknown> = {
      name: name.value.trim(),
      sortOrder: sortOrder.value,
      propertyDefinitions: toPropertyDefinitions(),
    }
    if (parentId.value && parentId.value !== NO_PARENT_VALUE) {
      payload.parentId = parentId.value
    }

    const created = await api.post<{ id: string }>('/equipment-categories', payload)
    if (created.id) await uploadPhoto(created.id)

    toast.success(t('inventory.categoryCreated'))
    resetForm()
    emit('created')
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    isSaving.value = false
  }
}

function resetForm() {
  name.value = ''
  parentId.value = NO_PARENT_VALUE
  sortOrder.value = getNextSortOrder()
  properties.value = []
  clearPhoto()
  validation.resetValidation()
}

function handleOpenChange(value: boolean) {
  if (!value) resetForm()
  emit('update:open', value)
}

watch(() => props.open, (val) => {
  if (val) resetForm()
})
</script>

<template>
  <FormSheet
    :open="open"
    :title="t('inventory.createCategory')"
    :description="t('inventory.categories')"
    size="lg"
    novalidate
    :submitting="isSaving"
    @update:open="handleOpenChange"
    @submit="handleSave"
  >
    <CategoryFormFields
      v-model:name="name"
      v-model:parent-id="parentId"
      v-model:sort-order="sortOrder"
      v-model:properties="properties"
      :parent-options="parentOptions"
      :photo-url="photoPreview"
      :properties-hint="t('inventory.categoryPropertiesCreateHint')"
      @photo-selected="selectPhoto"
      @photo-removed="clearPhoto"
      :name-error="validation.errorOf('name')"
      @name-blur="validation.touchField('name')"
    />
  </FormSheet>
</template>
