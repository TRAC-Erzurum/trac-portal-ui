<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Clock } from 'lucide-vue-next'
import AlertBanner from '@/components/shared/AlertBanner.vue'

const { t } = useI18n()
</script>

<template>
  <!-- Boxed below `lg`; from `lg` up a full-width strip of the canvas, so only the bottom border stays. -->
  <AlertBanner
    tone="warning"
    :icon="Clock"
    :message="t('auth.pendingApprovalBanner')"
    class="lg:rounded-none lg:border-x-0 lg:border-t-0 font-medium"
    aria-live="polite"
  />
</template>
