<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ImagePlus, X } from 'lucide-vue-next'
import CategoryTreeSelect from '@/components/inventory/CategoryTreeSelect.vue'
import DynamicPropertyFields from '@/components/inventory/DynamicPropertyFields.vue'
import StationFields from '@/components/inventory/StationFields.vue'
import type { StationForm } from '@/components/inventory/useStationForm'
import {
  MAX_EQUIPMENT_PHOTOS,
  type EquipmentCategoryNode,
  type EquipmentPhoto,
  type EquipmentPropertyDefinition,
  type EquipmentPropertyValue,
  type EquipmentStatusOption,
} from '@/components/inventory/useEquipmentForm'
import { FormField, IconButton, ImageViewer, type ImageViewerImage } from '@/components/shared'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { getUploadedFileUrl } from '@/composables'

/** Form body shared by `CreateEquipmentSheet` and `EditEquipmentSheet`. */
const props = withDefaults(
  defineProps<{
    categories: EquipmentCategoryNode[]
    statuses: EquipmentStatusOption[]
    effectiveProperties: EquipmentPropertyDefinition[]
    /** The category of existing equipment cannot be changed. */
    categoryDisabled?: boolean
    /** Photos already saved on the equipment. */
    storedPhotos?: EquipmentPhoto[]
    /** Previews of the photos that are uploaded on save. */
    newPhotoUrls: string[]
    newPhotoCount: number
    photoError?: string
    /** Errors of the required fields, by field name. */
    errors?: { categoryId?: string; statusId?: string }
    station?: StationForm
    /** Base call sign of the station; empty hides the station section. */
    stationCallSign?: string
  }>(),
  {
    categoryDisabled: false,
    storedPhotos: () => [],
    errors: () => ({}),
    photoError: undefined,
    station: undefined,
    stationCallSign: '',
  },
)

const emit = defineEmits<{
  'add-photos': [files: File[]]
  'remove-new-photo': [index: number]
  'remove-stored-photo': [photoId: string]
  /** A required field lost focus. */
  'field-blur': [field: 'categoryId' | 'statusId']
}>()

const categoryId = defineModel<string | undefined>('categoryId')
const statusId = defineModel<string | undefined>('statusId')
const label = defineModel<string>('label', { required: true })
const note = defineModel<string>('note', { required: true })
const quantity = defineModel<number>('quantity', { required: true })
const isVisible = defineModel<boolean>('isVisible', { required: true })
const propertyValues = defineModel<EquipmentPropertyValue[]>('propertyValues', { required: true })

defineSlots<{
  /** Extra section between the note and the category properties */
  'after-details'?: () => unknown
}>()

const { t } = useI18n()

const photoCount = computed(() => props.storedPhotos.length + props.newPhotoCount)

const photoViewerIndex = ref<number | null>(null)
const photoImages = computed<ImageViewerImage[]>(() =>
  [
    ...props.storedPhotos.map((photo) => getUploadedFileUrl(photo.filePath)),
    ...props.newPhotoUrls.slice(0, props.newPhotoCount),
  ].map((src, index) => ({ src, alt: `${t('inventory.photos')} ${index + 1}` })),
)

function handlePhotoChange(event: Event) {
  const input = event.target as HTMLInputElement
  if (!input.files) return
  emit('add-photos', Array.from(input.files))
  input.value = ''
}
</script>

<template>
  <div class="space-y-6">
  <div class="space-y-4">
      <FormField v-slot="{ field }" :label="t('inventory.equipmentLabel')">
        <Input v-bind="field" v-model="label" :maxlength="100" />
      </FormField>

      <FormField
        v-slot="{ field }"
        :label="t('inventory.category')"
        required
        :error="errors.categoryId"
        @blur="emit('field-blur', 'categoryId')"
      >
        <CategoryTreeSelect
          v-bind="field"
          v-model="categoryId"
          :categories="categories"
          :disabled="categoryDisabled"
        />
      </FormField>
      <FormField
        v-slot="{ field }"
        :label="t('inventory.status')"
        required
        :error="errors.statusId"
        @blur="emit('field-blur', 'statusId')"
      >
        <Select v-model="statusId">
          <SelectTrigger v-bind="field" class="w-full">
            <SelectValue placeholder="" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="s in statuses" :key="s.id" :value="s.id">
              <div class="flex items-center gap-2">
                <span
                  class="size-2 rounded-full inline-block"
                  :style="{ backgroundColor: s.color || '#6b7280' }"
                />
                {{ s.name }}
              </div>
            </SelectItem>
          </SelectContent>
        </Select>
      </FormField>

      <FormField v-slot="{ field }" :label="t('inventory.quantity')">
        <Input v-bind="field" v-model.number="quantity" type="number" min="1" />
      </FormField>

    <FormField v-slot="{ field }" :label="t('inventory.equipmentNote')">
      <Textarea v-bind="field" v-model="note" rows="3" :maxlength="1000" />
    </FormField>

      <FormField v-slot="{ field }" :label="t('inventory.showOnMyProfile')" inline>
        <Checkbox
          v-bind="field"
          :model-value="isVisible"
          @update:model-value="(v) => (isVisible = v === true)"
        />
      </FormField>
    </div>

    <StationFields v-if="station && stationCallSign" :form="station" :call-sign="stationCallSign" />

    <slot name="after-details" />

    <FormField
      v-if="effectiveProperties.length > 0"
      :label="t('inventory.properties')"
      group
      label-class="text-muted-foreground"
    >
        <DynamicPropertyFields v-model="propertyValues" :properties="effectiveProperties" />
      </FormField>

    <FormField
      :label="`${t('inventory.photos')} (${t('common.maxUploadSize')})`"
      :hint="t('inventory.maxPhotosCount', { count: MAX_EQUIPMENT_PHOTOS })"
      :error="photoError || undefined"
      group
    >
      <div v-if="photoCount > 0" class="flex flex-wrap gap-2">
        <div v-for="(photo, index) in storedPhotos" :key="photo.id" class="relative size-20">
          <button
            type="button"
            class="size-20 overflow-hidden rounded-md border cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            :aria-label="photoImages[index]?.alt"
            @click="photoViewerIndex = index"
          >
            <img :src="getUploadedFileUrl(photo.filePath)" alt="" class="size-full object-cover" />
          </button>
          <IconButton variant="destructive"
            :label="t('common.delete')"
            size="icon-xs"
            class="absolute -top-2 -right-2"
            @click="emit('remove-stored-photo', photo.id)"
          >
            <X class="size-3.5" />
          </IconButton>
        </div>
        <div v-for="(_, idx) in newPhotoCount" :key="`new-${idx}`" class="relative size-20">
          <button
            type="button"
            class="size-20 overflow-hidden rounded-md border cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            :aria-label="photoImages[storedPhotos.length + idx]?.alt"
            @click="photoViewerIndex = storedPhotos.length + idx"
          >
            <img :src="newPhotoUrls[idx]" alt="" class="size-full object-cover" />
          </button>
          <IconButton variant="destructive"
            :label="t('common.delete')"
            size="icon-xs"
            class="absolute -top-2 -right-2"
            @click="emit('remove-new-photo', idx)"
          >
            <X class="size-3.5" />
          </IconButton>
        </div>
      </div>
      <ImageViewer
        :open="photoViewerIndex !== null"
        :images="photoImages"
        :index="photoViewerIndex ?? 0"
        @update:open="(value) => !value && (photoViewerIndex = null)"
      />

      <label
        v-if="photoCount < MAX_EQUIPMENT_PHOTOS"
        class="flex items-center gap-2 px-3 py-2 border border-dashed rounded-md cursor-pointer hover:bg-accent/50 transition-colors"
      >
        <ImagePlus class="size-4 text-muted-foreground" />
        <span class="text-sm text-muted-foreground">{{ t('inventory.uploadPhoto') }}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          class="hidden"
          @change="handlePhotoChange"
        />
      </label>
    </FormField>
  </div>
</template>
