<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FileType, Loader2, Upload, X } from 'lucide-vue-next'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetFooter } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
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

function resetState() {
  selectedFile.value = null
  selectedFileName.value = ''
  result.value = null
  hasImported.value = false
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
  if (!file) return
  const lowerName = file.name.toLowerCase()
  if (!lowerName.endsWith('.adi') && !lowerName.endsWith('.adif')) {
    toast.error(t('logbook.importInvalidFileType'))
    return
  }
  selectedFile.value = file
  selectedFileName.value = file.name
  result.value = null
}

async function handleImport() {
  if (!selectedFile.value || isImporting.value) return
  isImporting.value = true
  try {
    const formData = new FormData()
    formData.append('file', selectedFile.value)
    const response = await api.post<LogbookImportResponse>('/logbook/import', formData)
    result.value = response
    hasImported.value = true
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isImporting.value = false
  }
}

function close() {
  emit('update:open', false)
}
</script>

<template>
  <Sheet :open="open" @update:open="emit('update:open', $event)">
    <SheetContent class="sm:max-w-[640px] flex flex-col h-full">
      <SheetHeader class="px-6 py-4 border-b">
        <SheetTitle>{{ t('logbook.importTitle') }}</SheetTitle>
        <SheetDescription>{{ t('logbook.importDescription') }}</SheetDescription>
      </SheetHeader>

      <div class="flex-1 overflow-y-auto px-6 py-4 space-y-6">
        <div class="space-y-3">
          <input
            ref="fileInput"
            type="file"
            class="hidden"
            accept=".adi,.adif"
            @change="handleFileSelect"
          />
          <Button
            type="button"
            variant="outline"
            class="gap-2"
            :disabled="isImporting"
            @click="fileInput?.click()"
          >
            <Upload class="h-4 w-4" aria-hidden="true" />
            {{ t('logbook.importSelectFile') }}
          </Button>
          <p v-if="selectedFileName" class="flex items-center gap-2 text-sm font-medium">
            <FileType class="h-4 w-4" aria-hidden="true" />
            {{ selectedFileName }}
          </p>
        </div>

        <div v-if="result" role="status" class="space-y-3 pt-4 border-t">
          <h3 class="text-sm font-medium text-muted-foreground">{{ t('logbook.importResultTitle') }}</h3>
          <p class="text-sm font-medium">
            {{ t('logbook.importSummary', { imported: result.imported, confirmed: result.confirmed, netVerified: result.netVerified }) }}
          </p>
          <div v-if="result.skipped.length > 0" class="space-y-2">
            <h4 class="text-sm font-medium text-muted-foreground">{{ t('logbook.importSkippedTitle') }}</h4>
            <div class="max-h-72 overflow-auto border rounded-md">
              <table class="w-full text-xs text-left">
                <thead class="bg-muted sticky top-0">
                  <tr>
                    <th scope="col" class="px-2 py-2 border-b whitespace-nowrap">{{ t('logbook.importColumnRecord') }}</th>
                    <th scope="col" class="px-2 py-2 border-b whitespace-nowrap">{{ t('logbook.importColumnCallSign') }}</th>
                    <th scope="col" class="px-2 py-2 border-b whitespace-nowrap">{{ t('logbook.importColumnReason') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="item in result.skipped" :key="`${item.record}-${item.callSign}`" class="hover:bg-muted/50 transition-colors">
                    <td class="px-2 py-2 border-b">{{ item.record }}</td>
                    <td class="px-2 py-2 border-b font-medium">{{ item.callSign }}</td>
                    <td class="px-2 py-2 border-b">{{ te(`logbook.importReasons.${item.reason}`) ? t(`logbook.importReasons.${item.reason}`) : t('logbook.importReasons.failed') }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <SheetFooter class="px-6 py-4 border-t trac-sheet-actions">
        <div class="flex w-full justify-end gap-3">
          <Button type="button" variant="outline" class="trac-sheet-btn" :disabled="isImporting" @click="close">
            <X class="h-4 w-4 mr-2" aria-hidden="true" />
            {{ t('common.close') }}
          </Button>
          <Button
            type="button"
            variant="outline"
            class="trac-sheet-btn"
            :disabled="!selectedFile || isImporting || !!result"
            @click="handleImport"
          >
            <Loader2 v-if="isImporting" class="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            <Upload v-else class="mr-2 h-4 w-4" aria-hidden="true" />
            {{ isImporting ? t('logbook.importing') : t('logbook.importButton') }}
          </Button>
        </div>
      </SheetFooter>
    </SheetContent>
  </Sheet>
</template>
