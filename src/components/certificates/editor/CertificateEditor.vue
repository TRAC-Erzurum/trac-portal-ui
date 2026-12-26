<script setup lang="ts">
// Stub: owned by UI-2.
import type { CertificateTemplate } from '@/types/certificate'

defineProps<{
  open: boolean
  branchId: string
  template: CertificateTemplate | null
  branchName?: string
  branchCallSign?: string
}>()

defineEmits<{
  'update:open': [value: boolean]
  saved: [template: CertificateTemplate]
}>()
</script>

<template>
  <span v-if="open" hidden />
</template>
