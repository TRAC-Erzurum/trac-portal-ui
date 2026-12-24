<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Check, Edit, Plus, Tags, Trash2 } from 'lucide-vue-next'
import {
  ConfirmDialog,
  EmptyState,
  FormField,
  FormSheet,
  IconButton,
  SectionHeader,
  StatusBadge,
} from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { requiredRule, useFormValidation } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'

interface EquipmentStatus {
  id: string
  name: string
  color: string | null
  sortOrder: number
  isDefault: boolean
  isActive: boolean
}

const { t } = useI18n()

const statuses = ref<EquipmentStatus[]>([])
const isLoading = ref(true)
const loadFailed = ref(false)
const isSheetOpen = ref(false)
const isEditing = ref(false)
const editingStatus = ref<EquipmentStatus | null>(null)
const showDeleteDialog = ref(false)
const deletingStatus = ref<EquipmentStatus | null>(null)
const isDeleting = ref(false)
const isSaving = ref(false)

const formName = ref('')
const formColor = ref('#6b7280')
const formSortOrder = ref(0)
const formIsDefault = ref(false)

const { errorOf, touchField, submitForm, resetValidation } = useFormValidation(
  { name: [(value) => requiredRule(t('form.validation.required'))(value)] },
  { name: formName },
)

async function fetchStatuses() {
  isLoading.value = true
  loadFailed.value = false
  try {
    statuses.value = await api.get<EquipmentStatus[]>('/equipment-statuses')
  } catch {
    statuses.value = []
    loadFailed.value = true
  } finally {
    isLoading.value = false
  }
}

function openCreateSheet() {
  isEditing.value = false
  editingStatus.value = null
  formName.value = ''
  formColor.value = '#6b7280'
  formSortOrder.value = 0
  formIsDefault.value = false
  resetValidation()
  isSheetOpen.value = true
}

function openEditSheet(status: EquipmentStatus) {
  isEditing.value = true
  editingStatus.value = status
  formName.value = status.name
  formColor.value = status.color || '#6b7280'
  formSortOrder.value = status.sortOrder
  formIsDefault.value = status.isDefault
  resetValidation()
  isSheetOpen.value = true
}

function openDeleteDialog(status: EquipmentStatus) {
  deletingStatus.value = status
  showDeleteDialog.value = true
}

async function handleSave() {
  if (isSaving.value || !submitForm()) return

  isSaving.value = true
  try {
    const payload = {
      name: formName.value.trim(),
      color: formColor.value,
      sortOrder: formSortOrder.value,
      isDefault: formIsDefault.value,
    }

    if (isEditing.value && editingStatus.value) {
      await api.patch(`/equipment-statuses/${editingStatus.value.id}`, payload)
      toast.success(t('inventory.statusUpdated'))
    } else {
      await api.post('/equipment-statuses', payload)
      toast.success(t('inventory.statusCreated'))
    }

    isSheetOpen.value = false
    await fetchStatuses()
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    isSaving.value = false
  }
}

async function handleDelete() {
  if (!deletingStatus.value || isDeleting.value) return

  isDeleting.value = true
  try {
    await api.delete(`/equipment-statuses/${deletingStatus.value.id}`)
    toast.success(t('inventory.statusDeleted'))
    showDeleteDialog.value = false
    deletingStatus.value = null
    await fetchStatuses()
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    isDeleting.value = false
  }
}

onMounted(fetchStatuses)
</script>

<template>
  <div>
    <SectionHeader size="sm" :icon="Tags" :title="t('inventory.statuses')">
      <template #actions>
        <Button variant="outline" size="sm" @click="openCreateSheet">
          <Plus class="size-4" />
          {{ t('inventory.createStatus') }}
        </Button>
      </template>
    </SectionHeader>

    <div v-if="isLoading" class="space-y-1">
      <Skeleton v-for="i in 3" :key="i" class="h-12 rounded-lg" />
    </div>

    <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchStatuses" />

    <EmptyState v-else-if="statuses.length === 0" :icon="Tags" :message="t('common.noData')" />

    <div v-else class="space-y-1">
      <div
        v-for="status in statuses"
        :key="status.id"
        class="flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-accent/50 transition-colors group"
      >
        <div
          class="size-3.5 rounded-full flex-shrink-0 border"
          :style="{ backgroundColor: status.color || '#6b7280' }"
        />

        <span class="font-medium text-sm flex-1 truncate">{{ status.name }}</span>

        <StatusBadge v-if="status.isDefault">
          <template #icon><Check aria-hidden="true" /></template>
          {{ t('inventory.defaultStatus') }}
        </StatusBadge>

        <span class="text-xs text-muted-foreground">
          #{{ status.sortOrder }}
        </span>

        <div class="flex items-center gap-1 shrink-0">
          <IconButton
            variant="outline"
            :label="t('inventory.editStatus')"
            @click="openEditSheet(status)"
          >
            <Edit class="size-3.5" />
          </IconButton>
          <IconButton
            :label="t('inventory.deleteStatus')"
            variant="destructive"
            @click="openDeleteDialog(status)"
          >
            <Trash2 class="size-3.5" />
          </IconButton>
        </div>
      </div>
    </div>

    <FormSheet
      v-model:open="isSheetOpen"
      size="sm"
      :title="isEditing ? t('inventory.editStatus') : t('inventory.createStatus')"
      :description="t('inventory.statuses')"
      novalidate
      :submitting="isSaving"
      @submit="handleSave"
    >
      <FormField
        v-slot="{ field }"
        :label="t('inventory.statusName')"
        required
        :error="errorOf('name')"
        @blur="touchField('name')"
      >
        <Input v-bind="field" v-model="formName" autofocus />
      </FormField>

      <FormField v-slot="{ field, labelId }" :label="t('inventory.statusColor')">
        <div class="flex items-center gap-3">
          <input
            v-model="formColor"
            type="color"
            :aria-labelledby="labelId"
            class="h-9 w-12 rounded-md border cursor-pointer bg-transparent"
          />
          <Input
            v-bind="field"
            v-model="formColor"
            class="flex-1 font-mono text-sm"
            maxlength="7"
          />
        </div>
      </FormField>

      <FormField v-slot="{ field }" :label="t('inventory.sortOrder')">
        <Input v-bind="field" v-model.number="formSortOrder" type="number" min="0" />
      </FormField>

      <FormField v-slot="{ field }" :label="t('inventory.defaultStatus')" inline>
        <Checkbox
          v-bind="field"
          :model-value="formIsDefault"
          @update:model-value="(v) => (formIsDefault = v === true)"
        />
      </FormField>
    </FormSheet>

    <ConfirmDialog
      v-model:open="showDeleteDialog"
      :title="t('inventory.deleteStatus')"
      :description="deletingStatus?.name"
      :confirm-label="t('common.delete')"
      destructive
      :loading="isDeleting"
      @confirm="handleDelete"
    />
  </div>
</template>
