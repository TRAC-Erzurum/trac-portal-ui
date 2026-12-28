<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import EquipmentFormFields from '@/components/inventory/EquipmentFormFields.vue'
import EquipmentRelationsPanel from '@/components/inventory/EquipmentRelationsPanel.vue'
import { useEquipmentForm, type EquipmentPhoto } from '@/components/inventory/useEquipmentForm'
import { baseCallSign, useStationForm } from '@/components/inventory/useStationForm'
import { EmptyState, FormSheet } from '@/components/shared'
import { Skeleton } from '@/components/ui/skeleton'
import { requiredRule, useAprs, useFormValidation } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import type { EquipmentStation } from '@/types/communication-channel'

interface RelatedEquipment {
  id: string
  label?: string
  category?: { id: string; name: string; parent?: { name: string } }
  status?: { id: string; name: string; color?: string }
}

interface Equipment {
  id: string
  categoryId: string
  category: { id: string; name: string; parent?: { id: string; name: string; parent?: any }; photoPath?: string }
  statusId: string
  status: { id: string; name: string; color?: string }
  ownerType: 'operator' | 'branch'
  operatorId?: string | null
  branchId?: string | null
  label?: string
  note?: string
  isVisible: boolean
  quantity: number
  photos: EquipmentPhoto[]
  propertyValues: Array<{ id: string; propertyDefinitionId: string; propertyDefinition: { id: string; name: string; type: string }; value: any }>
  relationsAsSource?: Array<{ id: string; targetEquipment: RelatedEquipment; type: string }>
  relationsAsTarget?: Array<{ id: string; sourceEquipment: RelatedEquipment; type: string }>
  createdAt: string
  station?: EquipmentStation | null
}

interface Props {
  open: boolean
  equipmentId: string | null
}

const props = defineProps<Props>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  updated: []
}>()

const { t } = useI18n()

const equipment = ref<Equipment | null>(null)
const isLoading = ref(false)
const isSaving = ref(false)
const storedPhotos = ref<EquipmentPhoto[]>([])

const authStore = useAuthStore()
const { me: aprs, refresh: refreshAprs } = useAprs()
const station = useStationForm()
const { existing: existingStation } = station
/** Shown when there is a station, and on own equipment to those who can use APRS. */
const stationCallSign = computed(() => {
  if (existingStation.value) return baseCallSign(existingStation.value.stationCallSign)
  const item = equipment.value
  const own = item?.ownerType === 'operator' && item.operatorId === authStore.user?.operator?.id
  return own ? (aprs.value?.callSign ?? '') : ''
})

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

const RELATION_NONE = 'none'
const relationSelection = ref<Record<string, string>>({})

async function removeStoredPhoto(photoId: string) {
  if (!props.equipmentId) return
  try {
    await api.delete(`/equipment/${props.equipmentId}/photos/${photoId}`)
    toast.success(t('inventory.photoDeleted'))
    storedPhotos.value = storedPhotos.value.filter((p) => p.id !== photoId)
    if (equipment.value) {
      equipment.value.photos = equipment.value.photos.filter((p) => p.id !== photoId)
    }
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  }
}

const loadFailed = ref(false)

async function fetchEquipment() {
  if (!props.equipmentId) return
  isLoading.value = true
  loadFailed.value = false
  try {
    equipment.value = await api.get<Equipment>(`/equipment/${props.equipmentId}`)
    categoryId.value = equipment.value.categoryId
    statusId.value = equipment.value.statusId
    label.value = equipment.value.label || ''
    note.value = equipment.value.note || ''
    quantity.value = equipment.value.quantity ?? 1
    isVisible.value = equipment.value.isVisible
    propertyValues.value = equipment.value.propertyValues.map((pv) => ({
      propertyDefinitionId: pv.propertyDefinitionId,
      value: pv.value,
    }))
    storedPhotos.value = [...(equipment.value.photos || [])]
    clearPhotos()
    station.reset(equipment.value.station ?? null)

    relationSelection.value = buildRelationSelection(equipment.value)

    await fetchEffectiveProperties(equipment.value.categoryId)
  } catch {
    equipment.value = null
    loadFailed.value = true
  } finally {
    isLoading.value = false
  }
}

function buildRelationSelection(eq: Equipment): Record<string, string> {
  const map: Record<string, string> = {}
  for (const r of eq.relationsAsSource || []) {
    if (r.targetEquipment?.id) map[r.targetEquipment.id] = r.type
  }
  for (const r of eq.relationsAsTarget || []) {
    if (r.sourceEquipment?.id) map[r.sourceEquipment.id] = r.type
  }
  return map
}

async function applyRelationChanges() {
  if (!equipment.value?.id) return
  const current = new Map<string, { relationId: string; type: string }>()
  for (const r of equipment.value.relationsAsSource || []) {
    if (r.targetEquipment?.id) current.set(r.targetEquipment.id, { relationId: r.id, type: r.type })
  }
  for (const r of equipment.value.relationsAsTarget || []) {
    if (r.sourceEquipment?.id) current.set(r.sourceEquipment.id, { relationId: r.id, type: r.type })
  }
  const desired = relationSelection.value

  for (const [otherId, entry] of current) {
    const want = desired[otherId] ?? RELATION_NONE
    if (want === RELATION_NONE || want !== entry.type) {
      try {
        await api.delete(`/equipment/${equipment.value.id}/relations/${entry.relationId}`)
      } catch (e) {
        const err = e as ApiError
        toast.error(translateError(err.message))
      }
    }
  }
  for (const [otherId, type] of Object.entries(desired)) {
    if (!type || type === RELATION_NONE) continue
    const cur = current.get(otherId)
    if (cur?.type === type) continue
    try {
      await api.post(`/equipment/${equipment.value.id}/relations`, {
        targetEquipmentId: otherId,
        type,
      })
    } catch (e) {
      const err = e as ApiError
      toast.error(translateError(err.message))
    }
  }
}

const { errorOf, touchField, submitForm, resetValidation } = useFormValidation(
  { statusId: [(value) => requiredRule(t('form.validation.required'))(value)] },
  { statusId },
)

async function handleSave() {
  if (isSaving.value || isLoading.value || !equipment.value) return
  // Both run, so that every field error shows at once.
  const formValid = submitForm()
  const stationValid = !stationCallSign.value || station.validate()
  if (!formValid || !stationValid) return
  if (!props.equipmentId) return

  isSaving.value = true
  try {
    const payload: Record<string, unknown> = {
      statusId: statusId.value,
      label: label.value.trim() || null,
      note: note.value.trim() || null,
      quantity: quantity.value,
      isVisible: isVisible.value,
      propertyValues: filledPropertyValues(),
      ...(stationCallSign.value ? station.payload() : {}),
    }

    await api.patch(`/equipment/${props.equipmentId}`, payload)

    await uploadPhotos(props.equipmentId)

    await applyRelationChanges()

    await fetchEquipment()
    toast.success(t('inventory.equipmentUpdated'))
    emit('updated')
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    isSaving.value = false
  }
}

function handleOpenChange(value: boolean) {
  if (!value) {
    equipment.value = null
    effectiveProperties.value = []
    relationSelection.value = {}
    clearPhotos()
  }
  emit('update:open', value)
}

watch(
  () => [props.open, props.equipmentId] as const,
  ([open, id]) => {
    if (open && id) {
      resetValidation()
      fetchCategories()
      fetchStatuses()
      fetchEquipment()
      refreshAprs()
    }
  },
  { immediate: true },
)
</script>

<template>
  <FormSheet
    :open="open"
    :title="t('inventory.editEquipment')"
    :description="t('inventory.equipment')"
    novalidate
    :submitting="isSaving"
    @update:open="handleOpenChange"
    @submit="handleSave"
  >
    <div v-if="isLoading" class="space-y-4">
      <Skeleton v-for="i in 4" :key="i" class="h-10" />
    </div>

    <EmptyState v-else-if="loadFailed" compact variant="error" @retry="fetchEquipment" />

    <div v-else-if="equipment" class="space-y-6">
      <EquipmentFormFields
        v-model:category-id="categoryId"
        v-model:status-id="statusId"
        v-model:label="label"
        v-model:note="note"
        v-model:quantity="quantity"
        v-model:is-visible="isVisible"
        v-model:property-values="propertyValues"
        category-disabled
        :categories="categories"
        :statuses="statuses"
        :effective-properties="effectiveProperties"
        :stored-photos="storedPhotos"
        :photo-error="photoError"
        :new-photo-urls="photoPreviewUrls"
        :new-photo-count="photoFiles.length"
        @add-photos="addPhotos($event, storedPhotos.length)"
        @remove-new-photo="removePhoto"
        @remove-stored-photo="removeStoredPhoto"
        :errors="{ statusId: errorOf('statusId') }"
        @field-blur="touchField"
        :station="station"
        :station-call-sign="stationCallSign"
      />

      <EquipmentRelationsPanel
        v-if="equipment.id"
        :equipment-id="equipment.id"
        :owner-type="equipment.ownerType"
        :owner-id="(equipment.ownerType === 'operator' ? equipment.operatorId : equipment.branchId) || ''"
        :relations-as-source="equipment.relationsAsSource || []"
        :relations-as-target="equipment.relationsAsTarget || []"
        :can-edit="true"
        :defer-save="true"
        :relation-draft="relationSelection"
        @update:relation-draft="relationSelection = $event"
        @updated="fetchEquipment"
      />
    </div>
  </FormSheet>
</template>
