<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Edit, ImagePlus, Plus, Settings2, Trash2, X } from 'lucide-vue-next'
import CategoryPropertyEditor from '@/components/inventory/CategoryPropertyEditor.vue'
import { NO_PARENT_VALUE, type CategoryPropertyDraft } from '@/components/inventory/useCategoryForm'
import { EmptyState, FormField, IconButton, ImageViewer, SectionHeader, StatusBadge } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { CategoryWithLevel } from '@/lib/category-utils'

/** Form body shared by `CreateCategorySheet` and `EditCategorySheet`. */
defineProps<{
  parentOptions: CategoryWithLevel<{ id: string; name: string }>[]
  /** Photo to show: a new file's preview or the stored photo. */
  photoUrl: string | null
  propertiesHint?: string
  /** Error shown under the name field. */
  nameError?: string
}>()

const emit = defineEmits<{
  'photo-selected': [file: File]
  'photo-removed': []
  /** The name field lost focus. */
  'name-blur': []
}>()

const name = defineModel<string>('name', { required: true })
const parentId = defineModel<string>('parentId', { required: true })
const sortOrder = defineModel<number>('sortOrder', { required: true })
const properties = defineModel<CategoryPropertyDraft[]>('properties', { required: true })

const { t } = useI18n()
const photoViewerOpen = ref(false)

const VALID_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const showAddProperty = ref(false)
/** Why the last chosen photo was refused. */
const photoError = ref<string>()
const editingPropertyKey = ref<string | null>(null)

const sortedProperties = computed(() =>
  [...properties.value].sort((a, b) => a.sortOrder - b.sortOrder),
)

function getPropertyKey(prop: CategoryPropertyDraft): string {
  return prop.tempId ?? prop.id ?? ''
}

function handlePropertySaved(data: Record<string, unknown>, key?: string) {
  const fields = {
    name: String(data.name),
    type: String(data.type),
    isRequired: Boolean(data.isRequired),
    sortOrder: Number(data.sortOrder ?? 0),
    enumValues: Array.isArray(data.enumValues) ? data.enumValues : null,
    numberArrayMaxLength: data.numberArrayMaxLength != null ? Number(data.numberArrayMaxLength) : null,
    minValue: data.minValue != null ? Number(data.minValue) : null,
    maxValue: data.maxValue != null ? Number(data.maxValue) : null,
  }
  if (key) {
    properties.value = properties.value.map((p) => {
      if (getPropertyKey(p) !== key) return p
      return p.id ? { id: p.id, ...fields } : { tempId: p.tempId, ...fields }
    })
  } else {
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`
    properties.value = [...properties.value, { tempId, ...fields }]
  }
  showAddProperty.value = false
  editingPropertyKey.value = null
}

function handlePropertyDelete(key: string) {
  properties.value = properties.value.filter((p) => getPropertyKey(p) !== key)
  editingPropertyKey.value = null
}

function handlePhotoChange(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return

  if (!VALID_PHOTO_TYPES.includes(file.type)) {
    photoError.value = t('error.invalidFileType')
    return
  }
  photoError.value = undefined
  emit('photo-selected', file)
}
</script>

<template>
  <div class="space-y-6">
  <div class="space-y-4">
    <FormField
      v-slot="{ field }"
      :label="t('inventory.categoryName')"
      required
      :error="nameError"
      @blur="emit('name-blur')"
    >
      <Input v-bind="field" v-model="name" autofocus />
    </FormField>

    <FormField v-slot="{ field }" :label="t('inventory.parentCategory')">
      <Select v-model="parentId">
        <SelectTrigger v-bind="field" class="w-full">
          <SelectValue :placeholder="t('inventory.noParentCategory')" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem :value="NO_PARENT_VALUE">{{ t('inventory.noParentCategory') }}</SelectItem>
          <SelectItem
            v-for="item in parentOptions"
            :key="item.category.id"
            :value="item.category.id"
          >
            <span :style="{ paddingLeft: `${item.level * 12}px` }">{{ item.category.name }}</span>
          </SelectItem>
        </SelectContent>
      </Select>
    </FormField>

    <FormField v-slot="{ field }" :label="t('inventory.sortOrder')">
      <Input v-bind="field" v-model.number="sortOrder" type="number" min="0" />
    </FormField>

    <FormField :label="t('inventory.categoryPhoto')" group :error="photoError">
      <div v-if="photoUrl" class="relative size-32">
        <button
          type="button"
          class="size-32 overflow-hidden rounded-md border cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          :aria-label="t('inventory.categoryPhoto')"
          @click="photoViewerOpen = true"
        >
          <img :src="photoUrl" alt="" class="size-full object-cover" />
        </button>
        <ImageViewer
          v-model:open="photoViewerOpen"
          :images="[{ src: photoUrl, alt: t('inventory.categoryPhoto') }]"
        />
        <IconButton variant="destructive"
          :label="t('common.delete')"
          size="icon-xs"
          class="absolute -top-2 -right-2"
          @click="emit('photo-removed')"
        >
          <X class="size-3.5" />
        </IconButton>
      </div>
      <label
        v-else
        class="flex items-center gap-2 px-3 py-2 border border-dashed rounded-md cursor-pointer hover:bg-accent/50 transition-colors"
      >
        <ImagePlus class="size-4 text-muted-foreground" />
        <span class="text-sm text-muted-foreground">{{ t('inventory.uploadPhoto') }}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          class="hidden"
          @change="handlePhotoChange"
        />
      </label>
    </FormField>
  </div>

    <section class="space-y-4">
      <SectionHeader size="sm" as="h3" :icon="Settings2" :title="t('inventory.categoryProperties')">
        <template #actions>
          <Button type="button" variant="outline" size="sm" @click="showAddProperty = true">
            <Plus class="size-4" />
            {{ t('inventory.addProperty') }}
          </Button>
        </template>
      </SectionHeader>
      <p v-if="propertiesHint" class="text-xs text-muted-foreground">{{ propertiesHint }}</p>

      <EmptyState
        v-if="sortedProperties.length === 0 && !showAddProperty"
        compact
        :message="t('common.noData')"
      />

      <div class="space-y-3">
        <div
          v-for="prop in sortedProperties"
          :key="getPropertyKey(prop)"
          class="border rounded-md p-3"
        >
          <CategoryPropertyEditor
            v-if="editingPropertyKey === getPropertyKey(prop)"
            :property="prop"
            @save="(data) => handlePropertySaved(data, getPropertyKey(prop))"
            @cancel="editingPropertyKey = null"
          />
          <div v-else class="flex items-center justify-between">
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2">
                <span class="font-medium text-sm">{{ prop.name }}</span>
                <StatusBadge>{{ t(`inventory.propertyTypes.${prop.type}`) }}</StatusBadge>
                <span v-if="prop.isRequired" class="text-xs text-warning-strong">
                  {{ t('inventory.required') }}
                </span>
              </div>
              <div v-if="prop.enumValues?.length" class="mt-1 flex flex-wrap gap-1">
                <StatusBadge v-for="val in prop.enumValues" :key="val" class="font-normal text-foreground">
                  {{ val }}
                </StatusBadge>
              </div>
            </div>
            <div class="flex items-center gap-1 ml-2">
              <IconButton
                variant="outline"
                :label="t('inventory.editProperty')"
                @click="editingPropertyKey = getPropertyKey(prop)"
              >
                <Edit class="size-3.5" />
              </IconButton>
              <IconButton variant="destructive"
                :label="t('inventory.deleteProperty')"
                @click="handlePropertyDelete(getPropertyKey(prop))"
              >
                <Trash2 class="size-3.5" />
              </IconButton>
            </div>
          </div>
        </div>

        <div v-if="showAddProperty" class="border rounded-md p-3">
          <CategoryPropertyEditor
            @save="(data) => handlePropertySaved(data)"
            @cancel="showAddProperty = false"
          />
        </div>
      </div>
    </section>
  </div>
</template>
