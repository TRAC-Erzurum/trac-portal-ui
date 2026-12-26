<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChevronRight } from 'lucide-vue-next'
import CertificateTemplateThumbnail from '@/components/certificates/CertificateTemplateThumbnail.vue'
import CertificateEditor from '@/components/certificates/editor/CertificateEditor.vue'
import {
  getCertificateContextValues,
  type CertificateContext,
  type CertificateValues,
} from '@/components/certificates/certificate-fields'
import { DetailSheet, ImageViewer } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { getUploadedFileUrl } from '@/composables'
import { useAuthStore } from '@/stores/auth'
import type { CertificateTemplate } from '@/types/certificate'

/** Certificate template field of a form: the chosen template as a card, the others in a sheet. */
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  /** `''` means no template. */
  modelValue: string
  templates: CertificateTemplate[]
  branchId: string
  context: CertificateContext
  /** Fetches `templates` again. */
  reload: () => Promise<void>
  allowNone?: boolean
  /** Form values shown in the full-screen preview instead of the field labels. */
  knownValues?: CertificateValues
  branchName?: string
  branchCallSign?: string
  disabled?: boolean
  loading?: boolean
  invalid?: boolean
  id?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  blur: []
}>()

const { t } = useI18n()
const authStore = useAuthStore()

const canManage = computed(() => authStore.canLeadBranch(props.branchId))
const selected = computed(() => props.templates.find((tpl) => tpl.id === props.modelValue) ?? null)
const labelValues = computed(() => getCertificateContextValues(t, props.context))
const previewValues = computed(() => getCertificateContextValues(t, props.context, props.knownValues))

const emptyText = computed(() => {
  if (props.disabled) return t('certificates.noTemplate')
  if (props.templates.length === 0) return t('certificates.picker.emptyNoManage')
  return props.allowNone ? t('certificates.noTemplate') : t('certificates.picker.choose')
})
/** With no template there is no list to open. */
const canOpenList = computed(() => !props.disabled && props.templates.length > 0)

const listOpen = ref(false)
const setListOpen = (open: boolean) => {
  listOpen.value = open
  if (!open) emit('blur')
}
const select = (id: string) => {
  emit('update:modelValue', id)
  setListOpen(false)
}

const viewerOpen = ref(false)
const viewerImages = computed(() =>
  selected.value?.imagePath
    ? [{ src: getUploadedFileUrl(selected.value.imagePath), alt: selected.value.name }]
    : [],
)

const editorOpen = ref(false)
const editorTemplate = ref<CertificateTemplate | null>(null)
const openEditor = (template: CertificateTemplate | null) => {
  listOpen.value = false
  editorTemplate.value = template
  editorOpen.value = true
}
const onSaved = async (template: CertificateTemplate) => {
  // Reload first: parents clear ids they do not know.
  await props.reload()
  emit('update:modelValue', template.id)
}
</script>

<template>
  <div class="min-w-0">
    <Skeleton v-if="loading" class="h-20 w-full" />

    <Card v-else-if="selected" compact :class="['relative flex-row items-center', invalid && 'border-destructive']">
      <button
        type="button"
        class="relative z-10 w-24 shrink-0 cursor-zoom-in rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        :aria-label="t('certificates.picker.preview')"
        @click="viewerOpen = true"
      >
        <CertificateTemplateThumbnail :template="selected" :placeholders="labelValues" :max-height="96" />
      </button>
      <button
        v-bind="$attrs"
        :id="id"
        type="button"
        class="min-w-0 flex-1 cursor-pointer truncate text-left text-sm outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring disabled:cursor-default"
        :disabled="disabled"
        :aria-invalid="invalid || undefined"
        aria-haspopup="dialog"
        @click="setListOpen(true)"
      >
        {{ selected.name }}
      </button>
      <Button
        v-if="canManage && !disabled"
        type="button"
        variant="outline"
        size="sm"
        class="relative z-10"
        @click="openEditor(selected)"
      >
        {{ t('common.edit') }}
      </Button>
    </Card>

    <Card
      v-else-if="canOpenList"
      v-bind="$attrs"
      :id="id"
      as="button"
      compact
      interactive
      :class="['w-full flex-row items-center justify-between', invalid && 'border-destructive']"
      :aria-invalid="invalid || undefined"
      aria-haspopup="dialog"
      @click="setListOpen(true)"
    >
      <span class="text-sm text-muted-foreground">{{ emptyText }}</span>
      <ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Card>

    <Card v-else compact class="flex-row flex-wrap items-center justify-between">
      <p :id="id" class="text-sm text-muted-foreground">{{ emptyText }}</p>
      <Button
        v-if="canManage && !disabled"
        type="button"
        variant="outline"
        size="sm"
        @click="openEditor(null)"
      >
        {{ t('certificates.picker.newTemplate') }}
      </Button>
    </Card>

    <DetailSheet :open="listOpen" :title="t('certificates.picker.title')" @update:open="setListOpen">
      <div v-if="canManage" class="flex justify-end">
        <Button type="button" variant="outline" size="sm" @click="openEditor(null)">
          {{ t('certificates.picker.newTemplate') }}
        </Button>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <Card
          v-if="allowNone"
          as="button"
          compact
          interactive
          class="items-center justify-center"
          :selected="!selected"
          :aria-pressed="!selected"
          @click="select('')"
        >
          <span class="text-sm">{{ t('certificates.noTemplate') }}</span>
        </Card>
        <Card
          v-for="tpl in templates"
          :key="tpl.id"
          as="button"
          compact
          interactive
          :selected="tpl.id === modelValue"
          :aria-pressed="tpl.id === modelValue"
          @click="select(tpl.id)"
        >
          <CertificateTemplateThumbnail :template="tpl" :placeholders="labelValues" />
          <span class="w-full truncate text-sm">{{ tpl.name }}</span>
        </Card>
      </div>
    </DetailSheet>

    <ImageViewer v-if="selected" v-model:open="viewerOpen" :images="viewerImages" :title="selected.name">
      <CertificateTemplateThumbnail :template="selected" :placeholders="previewValues" class="w-full" />
    </ImageViewer>

    <CertificateEditor
      v-if="canManage"
      v-model:open="editorOpen"
      :branch-id="branchId"
      :template="editorTemplate"
      :branch-name="branchName"
      :branch-call-sign="branchCallSign"
      @saved="onSaved"
    />
  </div>
</template>
