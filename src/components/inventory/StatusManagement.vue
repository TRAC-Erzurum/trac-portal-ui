<script setup lang="ts">
import { onMounted, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Check, Edit, Loader2, Plus, Tags, Trash2 } from 'lucide-vue-next'
import {
  ConfirmDialog,
  EmptyState,
  FormField,
  FormSheet,
  SectionHeader,
  StatusBadge,
} from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
const defaultFieldId = useId()

const statuses = ref<EquipmentStatus[]>([])
const isLoading = ref(true)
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

async function fetchStatuses() {
  isLoading.value = true
  try {
    statuses.value = await api.get<EquipmentStatus[]>('/equipment-statuses')
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
    statuses.value = []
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
  isSheetOpen.value = true
}

function openEditSheet(status: EquipmentStatus) {
  isEditing.value = true
  editingStatus.value = status
  formName.value = status.name
  formColor.value = status.color || '#6b7280'
  formSortOrder.value = status.sortOrder
  formIsDefault.value = status.isDefault
  isSheetOpen.value = true
}

function openDeleteDialog(status: EquipmentStatus) {
  deletingStatus.value = status
  showDeleteDialog.value = true
}

async function handleSave() {
  if (!formName.value.trim() || isSaving.value) return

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
          <Plus class="size-4 mr-2" />
          {{ t('inventory.createStatus') }}
        </Button>
      </template>
    </SectionHeader>

    <div v-if="isLoading" class="flex items-center justify-center py-12">
      <Loader2 class="size-6 animate-spin text-muted-foreground" />
    </div>

    <EmptyState v-else-if="statuses.length === 0" :icon="Tags" :message="t('common.noData')" />

    <div v-else class="space-y-1">
      <div
        v-for="status in statuses"
        :key="status.id"
        class="flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-accent/50 transition-colors group"
      >
        <div
          class="size-3.5 rounded-full flex-shrink-0 border border-border"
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
          <Button
            variant="outline"
            size="sm"
            class="size-7 p-0"
            @click="openEditSheet(status)"
            :aria-label="t('inventory.editStatus')"
          >
            <Edit class="size-3.5" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            class="size-7 p-0 trac-btn-destructive-outlined"
            @click="openDeleteDialog(status)"
            :aria-label="t('inventory.deleteStatus')"
          >
            <Trash2 class="size-3.5" />
          </Button>
        </div>
      </div>
    </div>

    <FormSheet
      v-model:open="isSheetOpen"
      :title="isEditing ? t('inventory.editStatus') : t('inventory.createStatus')"
      :description="t('inventory.statuses')"
      novalidate
      :submitting="isSaving"
      :submit-disabled="!formName.trim()"
      @submit="handleSave"
    >
      <FormField v-slot="{ field }" :label="t('inventory.statusName')" required>
        <Input v-bind="field" v-model="formName" autofocus />
      </FormField>

      <FormField v-slot="{ field, labelId }" :label="t('inventory.statusColor')">
        <div class="flex items-center gap-3">
          <input
            v-model="formColor"
            type="color"
            :aria-labelledby="labelId"
            class="h-9 w-12 rounded-md border border-border cursor-pointer bg-transparent"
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

      <div class="flex items-center gap-2">
        <Checkbox
          :id="defaultFieldId"
          :model-value="formIsDefault"
          @update:model-value="(v) => (formIsDefault = v === true)"
        />
        <Label :for="defaultFieldId" class="font-normal cursor-pointer">
          {{ t('inventory.defaultStatus') }}
        </Label>
      </div>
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
