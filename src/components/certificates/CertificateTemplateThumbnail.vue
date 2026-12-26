<script setup lang="ts">
import { computed } from 'vue'
import CertificateFilledPreview from '@/components/certificates/CertificateFilledPreview.vue'
import { normalizeCertificateTemplateElement } from '@/components/certificates/certificate-template-defaults'
import type { CertificateValues } from '@/components/certificates/certificate-fields'
import type { CertificateTemplate } from '@/types/certificate'

const props = defineProps<{
  template: CertificateTemplate
  placeholders: CertificateValues
  maxHeight?: number
}>()

const elements = computed(() => (props.template.elements ?? []).map(normalizeCertificateTemplateElement))
</script>

<template>
  <CertificateFilledPreview
    :key="template.id"
    :image-path="template.imagePath"
    :elements="elements"
    :placeholders="placeholders"
    :max-height="maxHeight"
  />
</template>
