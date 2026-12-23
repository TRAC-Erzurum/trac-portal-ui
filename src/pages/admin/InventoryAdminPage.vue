<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Boxes, Plus } from 'lucide-vue-next'
import CategoryTree from '@/components/inventory/CategoryTree.vue'
import CreateCategorySheet from '@/components/inventory/CreateCategorySheet.vue'
import EditCategorySheet from '@/components/inventory/EditCategorySheet.vue'
import StatusManagement from '@/components/inventory/StatusManagement.vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import { ConfirmDialog, EmptyState, SectionHeader } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'

interface CategoryProperty {
  id: string
  name: string
  type: string
  isRequired: boolean
  sortOrder: number
  enumValues: string[] | null
  numberArrayMaxLength: number | null
  minValue: number | null
  maxValue: number | null
}

interface Category {
  id: string
  name: string
  parentId: string | null
  photoPath: string | null
  sortOrder: number
  children: Category[]
  propertyDefinitions: CategoryProperty[]
  equipmentCount?: number
}

const { t } = useI18n()

const categories = ref<Category[]>([])
const isLoadingCategories = ref(true)
const categoriesFailed = ref(false)
const isCreateCategorySheetOpen = ref(false)
const isEditCategorySheetOpen = ref(false)
const selectedCategory = ref<Category | null>(null)
const showDeleteDialog = ref(false)
const deletingCategory = ref<Category | null>(null)
const isDeleting = ref(false)
/** Shared expand state so path to edited category can be expanded after save */
const categoryExpandedIds = ref<Set<string>>(new Set())

/** Returns ancestor ids (root to parent) for the category with targetId, so tree can expand path to it */
function getAncestorIds(tree: Category[], targetId: string, path: string[] = []): string[] | null {
  for (const c of tree) {
    if (c.id === targetId) return path
    const found = getAncestorIds(c.children ?? [], targetId, [...path, c.id])
    if (found) return found
  }
  return null
}

const fetchCategories = async () => {
  isLoadingCategories.value = true
  categoriesFailed.value = false
  try {
    categories.value = await api.get<Category[]>('/equipment-categories')
  } catch (e) {
    categories.value = []
    categoriesFailed.value = true
  } finally {
    isLoadingCategories.value = false
  }
}

const handleCategoryEdit = async (category: Category) => {
  try {
    const detail = await api.get<Category>(`/equipment-categories/${category.id}`)
    selectedCategory.value = detail
    isEditCategorySheetOpen.value = true
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  }
}

const handleCategoryDelete = (category: Category) => {
  deletingCategory.value = category
  showDeleteDialog.value = true
}

const confirmCategoryDelete = async () => {
  if (!deletingCategory.value || isDeleting.value) return
  isDeleting.value = true
  try {
    await api.delete(`/equipment-categories/${deletingCategory.value.id}`)
    toast.success(t('inventory.categoryDeleted'))
    showDeleteDialog.value = false
    deletingCategory.value = null
    fetchCategories()
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    isDeleting.value = false
  }
}

const handleCategoryCreated = () => {
  isCreateCategorySheetOpen.value = false
  fetchCategories()
}

const handleCategoryUpdated = () => {
  const editedCategoryId = selectedCategory.value?.id
  fetchCategories().then(() => {
    if (editedCategoryId && categories.value.length) {
      const ancestorIds = getAncestorIds(categories.value, editedCategoryId)
      if (ancestorIds?.length) {
        ancestorIds.forEach((id) => categoryExpandedIds.value.add(id))
        categoryExpandedIds.value = new Set(categoryExpandedIds.value)
      }
    }
  })
}

onMounted(() => {
  fetchCategories()
})
</script>

<template>
  <AppLayout :title="t('inventory.inventoryManagement')">
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
      <div>
        <SectionHeader :icon="Boxes" :title="t('inventory.categories')">
          <template #actions>
            <Button variant="outline" size="sm" @click="isCreateCategorySheetOpen = true">
              <Plus class="size-4" />
              {{ t('inventory.createCategory') }}
            </Button>
          </template>
        </SectionHeader>

        <div v-if="isLoadingCategories" class="space-y-2">
          <Skeleton v-for="i in 4" :key="i" class="h-12 rounded-lg" />
        </div>

        <EmptyState v-else-if="categoriesFailed" variant="error" @retry="fetchCategories" />

        <EmptyState
          v-else-if="categories.length === 0"
          :icon="Boxes"
          :message="t('inventory.noCategoriesYet')"
        />

        <CategoryTree
          v-else
          :categories="categories"
          :expanded-ids="categoryExpandedIds"
          @edit="handleCategoryEdit"
          @delete="handleCategoryDelete"
        />
      </div>

      <div>
        <Separator class="my-8 lg:hidden" />
        <StatusManagement />
      </div>
    </div>

    <CreateCategorySheet
      :open="isCreateCategorySheetOpen"
      :categories="categories"
      @update:open="isCreateCategorySheetOpen = $event"
      @created="handleCategoryCreated"
    />

    <EditCategorySheet
      v-if="selectedCategory"
      :open="isEditCategorySheetOpen"
      :category="selectedCategory"
      :categories="categories"
      @update:open="(v) => { isEditCategorySheetOpen = v; if (!v) selectedCategory = null }"
      @updated="handleCategoryUpdated"
    />

    <ConfirmDialog
      v-model:open="showDeleteDialog"
      :title="t('inventory.deleteCategory')"
      :description="deletingCategory?.name"
      :confirm-label="t('common.delete')"
      destructive
      :loading="isDeleting"
      @confirm="confirmCategoryDelete"
    />
  </AppLayout>
</template>
