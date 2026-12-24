<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Download, Radio, Trophy } from 'lucide-vue-next'
import CertificateFilledPreview from '@/components/certificates/CertificateFilledPreview.vue'
import { IconButton, ImageViewer, type ImageViewerImage } from '@/components/shared'
import { getUploadedFileUrl } from '@/composables'
import type { CertificateAssetItem, CertificatePreviewData } from '@/composables/useCertificateAssets'

/** A certificate in the full-screen `ImageViewer`, with its texts drawn over the template and a download button. */
const props = withDefaults(
  defineProps<{
    open: boolean
    certificate: Pick<CertificateAssetItem, 'netName' | 'netDate' | 'branchName'> | null
    preview: CertificatePreviewData | null
    netId?: string | null
    contestId?: string | null
    isDownloading?: boolean
    isLoading?: boolean
  }>(),
  {
    isDownloading: false,
    isLoading: false,
  },
)

const emit = defineEmits<{
  'update:open': [value: boolean]
  download: []
  'view-net': []
  'view-contest': []
}>()

const { t } = useI18n()

const title = computed(() => props.certificate?.netName || t('certificates.previewFull'))
const description = computed(() =>
  [props.certificate?.branchName, props.certificate?.netDate].filter(Boolean).join(' · ') || undefined,
)
const images = computed<ImageViewerImage[]>(() =>
  props.preview?.imagePath ? [{ src: getUploadedFileUrl(props.preview.imagePath), alt: title.value }] : [],
)
</script>

<template>
  <ImageViewer
    :open="props.open"
    :images="images"
    :title="title"
    :description="description"
    :loading="props.isLoading"
    @update:open="(value) => emit('update:open', value)"
  >
    <CertificateFilledPreview
      v-if="props.preview"
      :image-path="props.preview.imagePath"
      :elements="props.preview.elements"
      :placeholders="props.preview.placeholders"
      class="w-full"
    />
    <template #actions="{ buttonClass }">
      <IconButton
        :label="t('certificates.download')"
        size="icon"
        :class="buttonClass"
        :disabled="!props.certificate"
        :loading="props.isDownloading"
        @click="emit('download')"
      >
        <Download class="size-5" />
      </IconButton>
      <IconButton
        v-if="props.netId"
        :label="t('list.p10.viewNet')"
        size="icon"
        :class="buttonClass"
        @click="emit('view-net')"
      >
        <Radio class="size-5" />
      </IconButton>
      <IconButton
        v-if="props.contestId"
        :label="t('list.p10.goToContest')"
        size="icon"
        :class="buttonClass"
        @click="emit('view-contest')"
      >
        <Trophy class="size-5" />
      </IconButton>
    </template>
  </ImageViewer>
</template>
