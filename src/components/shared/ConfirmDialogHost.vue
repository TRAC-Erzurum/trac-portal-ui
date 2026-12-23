<script setup lang="ts">
import { onBeforeUnmount, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ConfirmDialog from '@/components/shared/ConfirmDialog.vue'
import { useConfirmHost, type ConfirmRequest } from '@/composables/useConfirm'

/** Renders the dialog for `useConfirm()`. Mounted once, in `App.vue`. */
const { t } = useI18n()
const { request, settle, register, unregister } = useConfirmHost()

register()
onBeforeUnmount(unregister)

// Keeps the last texts on screen while the closing animation runs.
const shown = shallowRef<ConfirmRequest | null>(null)
watch(request, (current) => {
  if (current) shown.value = current
}, { immediate: true, flush: 'sync' })
</script>

<template>
  <!-- The key gives each request a fresh dialog, so focus always starts on Cancel. -->
  <ConfirmDialog
    v-if="shown"
    :key="shown.id"
    :open="request !== null"
    :title="shown.options.title ?? t('common.confirmTitle')"
    :description="shown.options.description"
    :confirm-label="shown.options.confirmLabel"
    :cancel-label="shown.options.cancelLabel"
    :destructive="shown.options.destructive"
    @confirm="settle(true)"
    @cancel="settle(false)"
  />
</template>
