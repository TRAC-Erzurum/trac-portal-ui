<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Link2, Search } from 'lucide-vue-next'
import EquipmentFormFields from '@/components/inventory/EquipmentFormFields.vue'
import { useEquipmentForm } from '@/components/inventory/useEquipmentForm'
import { useStationForm } from '@/components/inventory/useStationForm'
import { EmptyState, FormSheet, SectionHeader } from '@/components/shared'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { requiredRule, useAprs, useFormValidation } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

interface OwnerEquipmentItem {
  id: string
  label?: string
  category?: { id: string; name: string; parent?: { name: string } }
  status?: { id: string; name: string; color?: string }
}

interface Props {
  open: boolean
  ownerType: 'operator' | 'branch'
  operatorId?: string
  branchId?: string
}

const props = defineProps<Props>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  created: []
}>()

const { t } = useI18n()

const {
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
  photoError,
  addPhotos,
  removePhoto,
  clearPhotos,
  uploadPhotos,
  filledPropertyValues,
} = useEquipmentForm()
const isSaving = ref(false)

const authStore = useAuthStore()
const { me: aprs, refresh: refreshAprs } = useAprs()
const station = useStationForm()
/** Offered on the user's own equipment to those who can use APRS. */
const stationCallSign = computed(() =>
  props.ownerType === 'operator' && props.operatorId === authStore.user?.operator?.id
    ? (aprs.value?.callSign ?? '')
    : '',
)

const RELATION_TYPES = ['accessory', 'part', 'mounted', 'used_together'] as const
const RELATION_NONE = 'none'

const ownerEquipment = ref<OwnerEquipmentItem[]>([])
const isLoadingOwnerEquipment = ref(false)
const ownerEquipmentFailed = ref(false)
const relationSearchQuery = ref('')
const relationSelection = ref<Record<string, string>>({})

const filteredOwnerEquipment = computed(() => {
  const list = ownerEquipment.value
  if (!relationSearchQuery.value.trim()) return list
  const q = relationSearchQuery.value.toLowerCase()
  return list.filter((eq) => {
    const lbl = (eq.label || '').toLowerCase()
    const catName = (eq.category?.name || '').toLowerCase()
    return lbl.includes(q) || catName.includes(q)
  })
})

const pendingRelationsForSubmit = computed(() =>
  Object.entries(relationSelection.value)
    .filter(
      ([, type]) => type && type !== RELATION_NONE && RELATION_TYPES.includes(type as (typeof RELATION_TYPES)[number]),
    )
    .map(([targetEquipmentId, type]) => ({ targetEquipmentId, type })),
)

function getDefaultStatusId(): string | undefined {
  return statuses.value.find((s) => s.isDefault)?.id
}

async function loadStatuses() {
  await fetchStatuses()
  if (!statusId.value) statusId.value = getDefaultStatusId()
}

async function fetchOwnerEquipment() {
  const ownerId =
    props.ownerType === 'operator' ? props.operatorId : props.ownerType === 'branch' ? props.branchId : null
  if (!ownerId) {
    ownerEquipment.value = []
    return
  }
  isLoadingOwnerEquipment.value = true
  ownerEquipmentFailed.value = false
  try {
    const endpoint =
      props.ownerType === 'operator'
        ? `/equipment/operator/${ownerId}?pageSize=100`
        : `/equipment/branch/${ownerId}?pageSize=100`
    const res = await api.get<{ data: OwnerEquipmentItem[]; total: number }>(endpoint)
    ownerEquipment.value = res.data || []
  } catch {
    ownerEquipment.value = []
    ownerEquipmentFailed.value = true
  } finally {
    isLoadingOwnerEquipment.value = false
  }
}

function equipmentDisplayName(eq: OwnerEquipmentItem): string {
  return eq.label || eq.category?.name || '—'
}

function equipmentCategoryPath(eq: OwnerEquipmentItem): string {
  if (!eq.category) return ''
  if (eq.category.parent?.name) return `${eq.category.parent.name} > ${eq.category.name}`
  return eq.category.name
}

function getRelationSelectionValue(equipmentId: string): string {
  return relationSelection.value[equipmentId] ?? RELATION_NONE
}

function setRelationSelection(equipmentId: string, value: string) {
  if (value === RELATION_NONE) {
    const next = { ...relationSelection.value }
    delete next[equipmentId]
    relationSelection.value = next
  } else {
    relationSelection.value = { ...relationSelection.value, [equipmentId]: value }
  }
}

watch(categoryId, (newId) => {
  propertyValues.value = []
  if (newId) {
    fetchEffectiveProperties(newId)
  } else {
    effectiveProperties.value = []
  }
})

const { errorOf, touchField, submitForm, resetValidation } = useFormValidation(
  {
    categoryId: [(value) => requiredRule(t('form.validation.required'))(value)],
    statusId: [(value) => requiredRule(t('form.validation.required'))(value)],
  },
  { categoryId, statusId },
)

async function handleSave() {
  if (isSaving.value) return
  // Both run, so that every field error shows at once.
  const formValid = submitForm()
  const stationValid = !stationCallSign.value || station.validate()
  if (!formValid || !stationValid) return

  isSaving.value = true
  try {
    const payload: Record<string, unknown> = {
      categoryId: categoryId.value,
      statusId: statusId.value,
      ownerType: props.ownerType,
      label: label.value.trim() || undefined,
      note: note.value.trim() || undefined,
      quantity: quantity.value,
      isVisible: isVisible.value,
      propertyValues: filledPropertyValues(),
      ...(stationCallSign.value ? station.payload() : {}),
    }

    if (props.ownerType === 'operator' && props.operatorId) {
      payload.operatorId = props.operatorId
    }
    if (props.ownerType === 'branch' && props.branchId) {
      payload.branchId = props.branchId
    }

    const created = await api.post<{ id: string }>('/equipment', payload)

    if (created.id) await uploadPhotos(created.id)

    for (const rel of pendingRelationsForSubmit.value) {
      try {
        await api.post(`/equipment/${created.id}/relations`, {
          targetEquipmentId: rel.targetEquipmentId,
          type: rel.type,
        })
      } catch (e) {
        const err = e as ApiError
        toast.error(translateError(err.message))
      }
    }

    toast.success(t('inventory.equipmentCreated'))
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
  categoryId.value = undefined
  statusId.value = getDefaultStatusId()
  label.value = ''
  note.value = ''
  quantity.value = 1
  isVisible.value = true
  propertyValues.value = []
  effectiveProperties.value = []
  clearPhotos()
  station.reset()
  relationSelection.value = {}
  relationSearchQuery.value = ''
  resetValidation()
}

function handleOpenChange(value: boolean) {
  if (!value) resetForm()
  emit('update:open', value)
}

watch(() => props.open, (val) => {
  if (val) {
    resetForm()
    fetchCategories()
    loadStatuses()
    fetchOwnerEquipment()
    refreshAprs()
  }
})

onMounted(() => {
  fetchCategories()
  loadStatuses()
})
</script>

<template>
  <FormSheet
    :open="open"
    :title="t('inventory.addEquipment')"
    :description="t('inventory.equipment')"
    novalidate
    :submitting="isSaving"
    @update:open="handleOpenChange"
    @submit="handleSave"
  >
    <EquipmentFormFields
      v-model:category-id="categoryId"
      v-model:status-id="statusId"
      v-model:label="label"
      v-model:note="note"
      v-model:quantity="quantity"
      v-model:is-visible="isVisible"
      v-model:property-values="propertyValues"
      :categories="categories"
      :statuses="statuses"
      :effective-properties="effectiveProperties"
      :photo-error="photoError"
      :new-photo-urls="photoPreviewUrls"
      :new-photo-count="photoFiles.length"
      @add-photos="addPhotos($event)"
      @remove-new-photo="removePhoto"
      :errors="{ categoryId: errorOf('categoryId'), statusId: errorOf('statusId') }"
      @field-blur="touchField"
      :station="station"
      :station-call-sign="stationCallSign"
    >
      <template #after-details>
        <section class="space-y-4">
          <SectionHeader size="sm" as="h3" :icon="Link2" :title="t('inventory.relatedEquipment')" />

          <div class="relative">
            <Search class="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              v-model="relationSearchQuery"
              :placeholder="t('inventory.searchEquipment')"
              class="pl-9 w-full sm:flex-1 sm:max-w-xs"
              :aria-label="t('inventory.searchEquipment')"
              @keydown.enter.prevent
            />
          </div>

          <div v-if="isLoadingOwnerEquipment" class="space-y-1">
            <Skeleton v-for="i in 3" :key="i" class="h-10" />
          </div>

          <EmptyState v-else-if="ownerEquipmentFailed" compact variant="error" @retry="fetchOwnerEquipment" />

          <div v-else-if="filteredOwnerEquipment.length" class="space-y-1">
            <div
              v-for="eq in filteredOwnerEquipment"
              :key="eq.id"
              class="flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-accent/50 transition-colors"
            >
              <span
                v-if="eq.status?.color"
                class="size-2.5 rounded-full shrink-0"
                :style="{ backgroundColor: eq.status.color }"
              />
              <div class="flex-1 min-w-0">
                <p class="text-sm font-medium truncate">{{ equipmentDisplayName(eq) }}</p>
                <p
                  v-if="equipmentCategoryPath(eq)"
                  class="text-xs text-muted-foreground truncate"
                >
                  {{ equipmentCategoryPath(eq) }}
                </p>
              </div>
              <Select
                :model-value="getRelationSelectionValue(eq.id)"
                @update:model-value="(v) => { if (v != null) setRelationSelection(eq.id, String(v)) }"
              >
                <SelectTrigger class="w-45 shrink-0 h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem :value="RELATION_NONE">
                    {{ t('inventory.noRelation') }}
                  </SelectItem>
                  <SelectItem
                    v-for="type in RELATION_TYPES"
                    :key="type"
                    :value="type"
                  >
                    {{ t(`inventory.relationType.${type}`) }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <EmptyState v-else compact :icon="Link2" :message="t('inventory.noRelationsYet')" />
        </section>
      </template>
    </EquipmentFormFields>
  </FormSheet>
</template>
