<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Clock } from 'lucide-vue-next'
import AlertBanner from '@/components/shared/AlertBanner.vue'

const { t } = useI18n()
</script>

<template>
  <!-- Full-width strip at the top of the layout, so only the bottom border stays. -->
  <AlertBanner
    tone="warning"
    :icon="Clock"
    :message="t('auth.pendingApprovalBanner')"
    class="rounded-none border-x-0 border-t-0 font-medium"
    aria-live="polite"
  />
</template>
