<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FileText, Upload } from 'lucide-vue-next'
import { FormField, FormSheet, SectionHeader } from '@/components/shared'
import { useFormValidation } from '@/composables'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { api, type ApiError } from '@/lib/api'
import { translateError } from '@/i18n'
import type { LogbookImportResponse } from '@/types/logbook'

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'imported': []
}>()

const { t, te } = useI18n()

const fileInput = ref<HTMLInputElement | null>(null)
const selectedFile = ref<File | null>(null)
const selectedFileName = ref('')
const isImporting = ref(false)
const result = ref<LogbookImportResponse | null>(null)
const hasImported = ref(false)
const isDragging = ref(false)
/** Why the last chosen file was refused. */
const fileError = ref<string | null>(null)

const { errorOf, submitForm, touchField, resetValidation } = useFormValidation(
  { file: [(value: File | null) => fileError.value ?? (!!value || t('form.validation.required'))] },
  { file: selectedFile },
)

function resetState() {
  selectedFile.value = null
  selectedFileName.value = ''
  result.value = null
  hasImported.value = false
  fileError.value = null
  resetValidation()
  if (fileInput.value) fileInput.value.value = ''
}

watch(
  () => props.open,
  (isOpen, wasOpen) => {
    if (isOpen || !wasOpen) return
    if (hasImported.value) emit('imported')
    resetState()
  },
)

function handleFileSelect(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) acceptFile(file)
}

function handleDrop(event: DragEvent) {
  isDragging.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file && !isImporting.value) acceptFile(file)
}

function acceptFile(file: File) {
  const lowerName = file.name.toLowerCase()
  if (!lowerName.endsWith('.adi') && !lowerName.endsWith('.adif')) {
    fileError.value = t('logbook.importInvalidFileType')
    touchField('file')
    return
  }
  fileError.value = null
  selectedFile.value = file
  selectedFileName.value = file.name
  result.value = null
}

async function handleImport() {
  if (isImporting.value || result.value) return
  fileError.value = null
  if (!submitForm() || !selectedFile.value) return
  isImporting.value = true
  try {
    const formData = new FormData()
    formData.append('file', selectedFile.value)
    const response = await api.post<LogbookImportResponse>('/logbook/import', formData)
    result.value = response
    hasImported.value = true
    toast.success(t('logbook.imported'))
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isImporting.value = false
  }
}
</script>

<template>
  <FormSheet
    :open="open"
    size="sm"
    :title="t('logbook.importTitle')"
    :description="t('logbook.importDescription')"
    novalidate
    :submitting="isImporting"
    :submit-disabled="!!result"
    @update:open="emit('update:open', $event)"
    @submit="handleImport"
  >
    <input
      ref="fileInput"
      type="file"
      class="hidden"
      accept=".adi,.adif"
      @change="handleFileSelect"
    />
    <FormField
      v-slot="{ field }"
      :label="t('logbook.importFile')"
      required
      :error="errorOf('file')"
    >
    <button
      v-bind="field"
      type="button"
      class="flex w-full items-center gap-3 rounded-lg border border-dashed border-input p-4 text-left outline-none transition-colors hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
      :class="isDragging ? 'border-primary bg-primary/5' : ''"
      :disabled="isImporting"
      @click="fileInput?.click()"
      @dragover.prevent="isDragging = true"
      @dragleave="isDragging = false"
      @drop.prevent="handleDrop"
    >
      <span class="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted">
        <FileText v-if="selectedFileName" class="size-4" aria-hidden="true" />
        <Upload v-else class="size-4 text-muted-foreground" aria-hidden="true" />
      </span>
      <span class="min-w-0 flex-1">
        <span class="block truncate text-sm font-medium">{{ selectedFileName || t('logbook.importSelectFile') }}</span>
        <span class="block text-xs text-muted-foreground">{{ t('logbook.importDropHint') }}</span>
      </span>
      <span v-if="selectedFileName" class="text-xs text-muted-foreground">{{ t('logbook.importChangeFile') }}</span>
    </button>
    </FormField>

    <div v-if="result" role="status" class="space-y-3">
      <SectionHeader size="sm" class="mb-0" :title="t('logbook.importResultTitle')" />
      <p class="text-sm font-medium">
        {{ t('logbook.importSummary', { imported: result.imported, confirmed: result.confirmed, netVerified: result.netVerified }) }}
      </p>
      <div v-if="result.skipped.length > 0" class="space-y-2">
        <SectionHeader size="sm" as="h4" class="mb-0" :title="t('logbook.importSkippedTitle')" />
        <div class="max-h-72 space-y-2 overflow-y-auto">
          <Card v-for="item in result.skipped" :key="`${item.record}-${item.callSign}`" compact>
            <div class="flex flex-wrap gap-x-3 gap-y-1 text-xs">
              <span class="min-w-0 font-medium wrap-anywhere">{{ item.callSign }}</span>
              <span class="min-w-0 wrap-anywhere">
                <span class="text-muted-foreground">{{ t('logbook.importColumnRecord') }}:</span>
                {{ item.record }}
              </span>
              <span class="min-w-0 wrap-anywhere">
                <span class="text-muted-foreground">{{ t('logbook.importColumnReason') }}:</span>
                {{ te(`logbook.importReasons.${item.reason}`) ? t(`logbook.importReasons.${item.reason}`) : t('logbook.importReasons.failed') }}
              </span>
            </div>
          </Card>
        </div>
      </div>
    </div>

    <template #footer="{ cancel, submitting }">
      <p v-if="!selectedFile" class="w-full text-xs text-muted-foreground">{{ t('common.selectFileFirst') }}</p>
      <Button type="button" variant="outline" :disabled="submitting" @click="cancel">
        {{ t('common.close') }}
      </Button>
      <Button
        type="submit"
        variant="default"
        :disabled="!!result"
        :loading="submitting"
      >
        {{ t('logbook.importButton') }}
      </Button>
    </template>
  </FormSheet>
</template>
