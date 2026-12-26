<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useEventListener, useLocalStorage, useMediaQuery } from '@vueuse/core'
import { toast } from 'vue-sonner'
import {
  AlignCenter,
  ArrowLeft,
  Eye,
  ImageUp,
  Palette,
  Plus,
  Redo2,
  Trash2,
  Type,
  Undo2,
} from 'lucide-vue-next'
import { getCertificateSampleValues, PLACEHOLDER_KEYS, type CertificateFieldKey } from '@/components/certificates/certificate-fields'
import { loadCertificateFonts } from '@/components/certificates/certificate-fonts'
import {
  copyCertificateTemplate,
  getCertificateTemplateUsage,
  listCertificateTemplates,
} from '@/components/certificates/certificate-template-api'
import {
  createDefaultCertificateElement,
  DEFAULT_SERIAL_ELEMENT,
  normalizeCertificateTemplateElement,
  toCertificateTemplateElementsPayload,
} from '@/components/certificates/certificate-template-defaults'
import { FullScreenLayer, IconButton, LowSheet, SectionHeader } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useConfirm } from '@/composables'
import { translateError } from '@/i18n'
import { api } from '@/lib/api'
import type { CertificateTemplate } from '@/types/certificate'
import EditorCanvas from './EditorCanvas.vue'
import EditorPanelAdd from './EditorPanelAdd.vue'
import EditorPanelAdvanced from './EditorPanelAdvanced.vue'
import EditorPanelAlign from './EditorPanelAlign.vue'
import EditorPanelContent from './EditorPanelContent.vue'
import EditorPanelStyle from './EditorPanelStyle.vue'
import { isSerialElement, type Box, type EditorElement } from './editor-types'
import { placeNewElement } from './placement'
import { clamp, round2 } from './snapping'
import { uploadCertificateImage } from './uploadCertificateImage'
import { useEditorHistory } from './useEditorHistory'

const props = defineProps<{
  open: boolean
  branchId: string
  /** `null` creates a new template. */
  template: CertificateTemplate | null
  branchName?: string
  branchCallSign?: string
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  /** The created or updated template, or the copy. */
  saved: [template: CertificateTemplate]
}>()

const { t } = useI18n()
const confirm = useConfirm()
const isDesktop = useMediaQuery('(min-width: 768px)')
const snap = useLocalStorage('certificate-editor-snap', true)

const name = ref('')
const imagePath = ref('')
const elements = shallowRef<EditorElement[]>([])
const selectedUid = ref<number | null>(null)
const preview = ref(false)
const longName = ref(false)
/** Which phone sheet is open. */
const panel = ref<'add' | 'text' | 'style' | 'align' | null>(null)
const sheetHeight = ref(0)
const choiceOpen = ref(false)
const saving = ref(false)
const uploading = ref(false)
const nameError = ref(false)
const fileError = ref<string | null>(null)
const baseline = ref('')
let nextUid = 1
/** Grows on every open and close, so that a late upload does not touch another session. */
let session = 0

const history = useEditorHistory(
  () => ({ imagePath: imagePath.value, elements: elements.value }),
  (state) => {
    imagePath.value = state.imagePath
    elements.value = state.elements
    if (!elements.value.some((el) => el.uid === selectedUid.value)) selectedUid.value = null
  },
)
const { canUndo, canRedo } = history

const selected = computed(() => elements.value.find((el) => el.uid === selectedUid.value) ?? null)
const usedFields = computed(
  () => new Set(elements.value.flatMap((el) => (el.type === 'placeholder' && el.placeholderKey ? [el.placeholderKey] : []))),
)
const title = computed(() => t(props.template ? 'certificates.edit' : 'certificates.create'))

const placeholders = computed(() => {
  if (preview.value) {
    return getCertificateSampleValues(t, {
      branchName: props.branchName,
      branchCallSign: props.branchCallSign,
      long: longName.value,
    })
  }
  return Object.fromEntries(PLACEHOLDER_KEYS.map((key) => [key, t(`certificates.placeholders.${key}`)]))
})

const serialize = () =>
  JSON.stringify([name.value.trim(), imagePath.value, toCertificateTemplateElementsPayload(elements.value)])
const dirty = computed(() => serialize() !== baseline.value)

function load() {
  const template = props.template
  const list = (template?.elements ?? []).map(normalizeCertificateTemplateElement)
  if (!list.some(isSerialElement)) list.push(normalizeCertificateTemplateElement(DEFAULT_SERIAL_ELEMENT))
  nextUid = 1
  name.value = template?.name ?? ''
  imagePath.value = template?.imagePath ?? ''
  elements.value = list.map((el) => ({ ...el, uid: nextUid++ }))
  selectedUid.value = null
  preview.value = false
  longName.value = false
  panel.value = null
  sheetHeight.value = 0
  choiceOpen.value = false
  saving.value = false
  uploading.value = false
  nameError.value = false
  fileError.value = null
  history.reset()
  baseline.value = serialize()
  void loadCertificateFonts()
}

// Only `open`: a parent that reloads its list must not wipe the edits in progress.
watch(
  () => props.open,
  (open) => {
    session++
    if (open) load()
  },
  { immediate: true },
)

watch(isDesktop, () => {
  panel.value = null
})
watch(panel, (value) => {
  if (!value) sheetHeight.value = 0
})

function close() {
  panel.value = null
  choiceOpen.value = false
  emit('update:open', false)
}

async function confirmDiscard() {
  return !dirty.value || confirm({
    title: t('certificates.editor.discardTitle'),
    description: t('certificates.editor.discardDescription'),
    confirmLabel: t('certificates.editor.discardConfirm'),
    destructive: true,
  })
}

async function requestClose() {
  if (saving.value) return
  if (await confirmDiscard()) close()
}

// Browser back closes the editor instead of leaving the page behind it.
const removeGuard = useRouter().beforeEach(async () => {
  if (!props.open) return true
  if (await confirmDiscard()) close()
  return false
})
onUnmounted(removeGuard)
useEventListener(window, 'beforeunload', (event: BeforeUnloadEvent) => {
  if (props.open && dirty.value) event.preventDefault()
})

function onCloseRequest() {
  if (selectedUid.value !== null) selectedUid.value = null
  else void requestClose()
}

function updateElement(uid: number, patch: Partial<EditorElement>, key?: string) {
  const current = elements.value.find((el) => el.uid === uid)
  if (!current) return
  if ((Object.keys(patch) as (keyof EditorElement)[]).every((field) => current[field] === patch[field])) return
  history.record(key && `${key}:${uid}`)
  elements.value = elements.value.map((el) => (el.uid === uid ? { ...el, ...patch } : el))
}

function updateSelected(patch: Partial<EditorElement>, key?: string) {
  if (selectedUid.value !== null) updateElement(selectedUid.value, patch, key)
}

function onDrag(uid: number, box: Box, first: boolean) {
  if (first) history.record()
  elements.value = elements.value.map((el) => (el.uid === uid ? { ...el, ...box } : el))
}

function addElement(type: 'static' | 'placeholder', key?: CertificateFieldKey) {
  history.record()
  const element: EditorElement = {
    ...createDefaultCertificateElement(type, key),
    ...placeNewElement(elements.value),
    textAlign: 'center',
    uid: nextUid++,
  }
  elements.value = [...elements.value, element]
  selectedUid.value = element.uid
  // A new text still needs its words.
  if (panel.value) panel.value = type === 'static' ? 'text' : null
}

function removeSelected() {
  const element = selected.value
  if (!element || isSerialElement(element)) return
  history.record()
  elements.value = elements.value.filter((el) => el.uid !== element.uid)
  selectedUid.value = null
  panel.value = null
}

function centerSelected() {
  if (selected.value) updateSelected({ x: round2((100 - selected.value.boxWidth) / 2) })
}

function togglePreview() {
  preview.value = !preview.value
  longName.value = false
  selectedUid.value = null
  panel.value = null
}

const fileInput = useTemplateRef<HTMLInputElement>('fileInput')

async function upload(file: File | undefined) {
  if (!file || uploading.value) return
  const current = session
  uploading.value = true
  fileError.value = null
  try {
    const path = await uploadCertificateImage(props.branchId, file)
    if (current !== session) return
    history.record()
    imagePath.value = path
  } catch (error) {
    if (current !== session) return
    const message = translateError((error as Error).message)
    fileError.value = message
    toast.error(message)
  } finally {
    if (current === session) uploading.value = false
  }
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  void upload(input.files?.[0])
  input.value = ''
}

const payload = () => ({
  name: name.value.trim(),
  imagePath: imagePath.value,
  elements: toCertificateTemplateElementsPayload(elements.value),
})

function finish(saved: CertificateTemplate, successKey: string) {
  toast.success(t(successKey))
  baseline.value = serialize()
  emit('saved', saved)
  close()
}

/** Runs a request with the saving state and shows its error. */
async function withSaving(request: () => Promise<void>) {
  if (saving.value) return
  saving.value = true
  try {
    await request()
  } catch (error) {
    toast.error(translateError((error as { message?: string }).message || 'error.somethingWentWrong'))
  } finally {
    saving.value = false
  }
}

async function patchTemplate(id: string) {
  const body = payload()
  const response = await api.patch<CertificateTemplate>(`/branches/${props.branchId}/certificate-templates/${id}`, body)
  const saved = response?.id && response.imagePath
    ? response
    : (await listCertificateTemplates(props.branchId)).find((item) => item.id === id) ?? { ...body, id }
  finish(saved, 'certificates.updateSuccess')
}

async function createTemplate() {
  const body = payload()
  const response = await api.post<CertificateTemplate>(`/branches/${props.branchId}/certificate-templates`, body)
  const saved = response?.id && response.imagePath
    ? response
    : (await listCertificateTemplates(props.branchId)).find(
        (item) => item.imagePath === body.imagePath && item.name === body.name,
      )
  finish(saved ?? { ...body, id: response?.id ?? '' }, 'certificates.createSuccess')
}

function save() {
  nameError.value = !name.value.trim()
  if (nameError.value || !imagePath.value) {
    if (!imagePath.value) fileError.value = t('form.validation.required')
    toast.error(t(nameError.value ? 'certificates.editor.nameRequired' : 'certificates.uploadImageFirst'))
    return
  }
  const id = props.template?.id
  void withSaving(async () => {
    if (!id) return createTemplate()
    const usage = await getCertificateTemplateUsage(props.branchId, id)
    // D232: a template in use asks whether to change it or save a copy.
    if (usage.nets || usage.schedulers || usage.contests) {
      panel.value = null
      choiceOpen.value = true
      return
    }
    await patchTemplate(id)
  })
}

function saveInPlace() {
  const id = props.template?.id
  choiceOpen.value = false
  if (id) void withSaving(() => patchTemplate(id))
}

function saveAsCopy() {
  const id = props.template?.id
  choiceOpen.value = false
  if (!id) return
  void withSaving(async () => {
    const body = payload()
    const copy = await copyCertificateTemplate(props.branchId, id, {
      ...body,
      name: t('certificates.copyName', { name: body.name }),
    })
    finish(copy, 'certificates.createSuccess')
  })
}

const root = useTemplateRef<HTMLElement>('root')

useEventListener(window, 'keydown', (event: KeyboardEvent) => {
  if (!props.open || event.defaultPrevented || panel.value || choiceOpen.value) return
  const target = event.target as HTMLElement
  // Not for keys pressed in a layer above the editor (menu, select list, confirm dialog).
  const layer = target.closest('[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]')
  if (layer && layer !== root.value?.closest('[role="dialog"]')) return
  if (target.closest('textarea, [contenteditable="true"], input:not([type="checkbox"]):not([type="color"])')) return

  if (event.ctrlKey || event.metaKey) {
    const key = event.key.toLowerCase()
    if (key === 'z') {
      event.preventDefault()
      if (event.shiftKey) history.redo()
      else history.undo()
    } else if (key === 'y' && event.ctrlKey) {
      event.preventDefault()
      history.redo()
    }
    return
  }

  const element = selected.value
  if (!element || preview.value) return
  if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault()
    removeSelected()
    return
  }
  const step = event.shiftKey ? 2 : 0.5
  const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key]
  if (!move) return
  event.preventDefault()
  updateElement(element.uid, {
    x: round2(clamp(element.x + move[0]!, 0, Math.max(0, 100 - element.boxWidth))),
    y: round2(clamp(element.y + move[1]!, 0, Math.max(0, 100 - element.boxHeight))),
  }, 'nudge')
})

const toolbar = computed(() => {
  const idle = !imagePath.value || preview.value
  const noSelection = idle || !selected.value
  return [
    { key: 'add' as const, label: t('certificates.editor.add'), icon: Plus, disabled: idle },
    { key: 'text' as const, label: t('certificates.editor.text'), icon: Type, disabled: noSelection },
    { key: 'style' as const, label: t('certificates.editor.style'), icon: Palette, disabled: noSelection },
    { key: 'align' as const, label: t('certificates.editor.align'), icon: AlignCenter, disabled: noSelection },
  ]
})

const panelTitle = computed(() => (panel.value ? t(`certificates.editor.${panel.value}`) : ''))
const deleteDisabled = computed(() => !selected.value || isSerialElement(selected.value))
</script>

<template>
  <FullScreenLayer :open="open" :label="title" @close-request="onCloseRequest">
    <div ref="root" class="flex min-h-0 flex-1 flex-col">
      <header class="shrink-0 border-b bg-background">
        <div class="flex items-center gap-2 px-2 py-2">
          <IconButton :label="t('certificates.editor.back')" size="icon" @click="requestClose">
            <ArrowLeft />
          </IconButton>
          <Input
            v-model="name"
            class="flex-1 md:max-w-sm"
            :aria-label="t('certificates.name')"
            :placeholder="t('certificates.name')"
            :aria-invalid="nameError && !name.trim()"
          />
          <div class="ml-auto flex items-center gap-1">
            <IconButton :label="t('certificates.editor.undo')" :disabled="!canUndo" @click="history.undo">
              <Undo2 />
            </IconButton>
            <IconButton :label="t('certificates.editor.redo')" :disabled="!canRedo" @click="history.redo">
              <Redo2 />
            </IconButton>
            <Button :loading="saving" :disabled="uploading" @click="save">{{ t('common.save') }}</Button>
          </div>
        </div>
        <div class="flex items-center gap-4 px-3 pb-2">
          <Button variant="outline" size="sm" class="aria-pressed:bg-accent" :aria-pressed="preview" :disabled="!imagePath" @click="togglePreview">
            <Eye />
            {{ t('certificates.editor.preview') }}
          </Button>
          <div v-if="preview" class="flex items-center gap-2">
            <Checkbox id="certificate-long-name" :model-value="longName" @update:model-value="longName = $event === true" />
            <Label for="certificate-long-name">{{ t('certificates.editor.longName') }}</Label>
          </div>
        </div>
      </header>

      <input ref="fileInput" type="file" accept="image/png,image/jpeg" class="hidden" @change="onFileChange">

      <div class="flex min-h-0 flex-1 flex-col md:flex-row">
        <EditorCanvas
          v-if="imagePath"
          :image-path="imagePath"
          :elements="elements"
          :placeholders="placeholders"
          :selected-uid="selectedUid"
          :preview="preview"
          :snap="snap"
          :inset="sheetHeight"
          @select="selectedUid = $event"
          @change="onDrag"
        />
        <div v-else class="flex min-h-0 min-w-0 flex-1 bg-muted p-4" @dragover.prevent @drop.prevent="upload($event.dataTransfer?.files[0])">
          <button
            type="button"
            class="flex flex-1 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-input bg-card p-6 text-center focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
            :disabled="uploading"
            @click="fileInput?.click()"
          >
            <ImageUp class="size-8 text-muted-foreground" />
            <span class="font-semibold">{{ t('certificates.editor.uploadTitle') }}</span>
            <span class="text-sm text-muted-foreground">{{ t('certificates.editor.uploadHint') }}</span>
            <span v-if="fileError" role="alert" class="text-sm text-destructive-strong">{{ fileError }}</span>
          </button>
        </div>

        <aside v-if="isDesktop" class="w-80 shrink-0 space-y-5 overflow-y-auto border-l bg-background p-4">
          <section class="space-y-2">
            <SectionHeader size="sm" :title="t('certificates.editor.background')" />
            <Button variant="outline" class="w-full" :loading="uploading" @click="fileInput?.click()">
              <ImageUp />
              {{ t(imagePath ? 'certificates.editor.replaceBackground' : 'certificates.uploadImage') }}
            </Button>
          </section>
          <section class="space-y-2">
            <SectionHeader size="sm" :title="t('certificates.editor.add')" />
            <EditorPanelAdd
              layout="menu"
              :used="usedFields"
              :disabled="!imagePath || preview"
              @add-text="addElement('static')"
              @add-field="addElement('placeholder', $event)"
            />
          </section>
          <template v-if="selected">
            <EditorPanelContent :element="selected" @update:content="updateSelected({ content: $event }, 'content')" />
            <section class="space-y-2">
              <SectionHeader size="sm" :title="t('certificates.editor.style')" />
              <EditorPanelStyle :element="selected" @update="updateSelected" />
            </section>
            <section class="space-y-2">
              <SectionHeader size="sm" :title="t('certificates.editor.align')" />
              <EditorPanelAlign
                v-model:snap="snap"
                :element="selected"
                @center="centerSelected"
                @update:text-align="updateSelected({ textAlign: $event })"
              />
            </section>
            <Button variant="destructive" class="w-full" :disabled="deleteDisabled" @click="removeSelected">
              <Trash2 />
              {{ t('common.delete') }}
            </Button>
            <p v-if="isSerialElement(selected)" class="text-xs text-muted-foreground">
              {{ t('certificates.serialNoCannotDelete') }}
            </p>
            <EditorPanelAdvanced :element="selected" @update="updateSelected" />
          </template>
        </aside>

        <nav v-else class="flex shrink-0 gap-1 border-t bg-background p-2">
          <Button
            v-for="item in toolbar"
            :key="item.key"
            variant="outline"
            size="sm"
            class="h-auto min-h-11 min-w-0 flex-1 flex-col gap-0.5"
            :disabled="item.disabled"
            @click="panel = item.key"
          >
            <component :is="item.icon" />
            {{ item.label }}
          </Button>
          <Button
            variant="destructive"
            size="sm"
            class="h-auto min-h-11 min-w-0 flex-1 flex-col gap-0.5"
            :disabled="deleteDisabled || preview"
            @click="removeSelected"
          >
            <Trash2 />
            {{ t('common.delete') }}
          </Button>
        </nav>
      </div>
    </div>

    <LowSheet
      :open="!isDesktop && panel !== null"
      :title="panelTitle"
      @update:open="!$event && (panel = null)"
      @resize="sheetHeight = $event"
    >
      <div v-if="panel === 'add'" class="space-y-3">
        <Button variant="outline" class="w-full" :loading="uploading" @click="fileInput?.click()">
          <ImageUp />
          {{ t('certificates.editor.replaceBackground') }}
        </Button>
        <EditorPanelAdd
          layout="list"
          :used="usedFields"
          @add-text="addElement('static')"
          @add-field="addElement('placeholder', $event)"
        />
      </div>
      <EditorPanelContent
        v-else-if="panel === 'text' && selected"
        :element="selected"
        @update:content="updateSelected({ content: $event }, 'content')"
      />
      <div v-else-if="panel === 'style' && selected" class="space-y-3">
        <EditorPanelStyle :element="selected" @update="updateSelected" />
        <EditorPanelAdvanced :element="selected" @update="updateSelected" />
      </div>
      <EditorPanelAlign
        v-else-if="panel === 'align' && selected"
        v-model:snap="snap"
        :element="selected"
        @center="centerSelected"
        @update:text-align="updateSelected({ textAlign: $event })"
      />
    </LowSheet>

    <LowSheet
      :open="choiceOpen"
      :title="t('common.save')"
      :description="t('certificates.editor.savedUseText')"
      desktop-panel
      @update:open="choiceOpen = $event"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-3">
          <Button variant="outline" class="flex-1" @click="saveAsCopy">{{ t('certificates.editor.saveAsCopy') }}</Button>
          <Button class="flex-1" @click="saveInPlace">{{ t('common.save') }}</Button>
        </div>
      </template>
    </LowSheet>
  </FullScreenLayer>
</template>
