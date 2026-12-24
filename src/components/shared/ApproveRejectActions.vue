<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'

/** The one approve/reject pair of the app, for a sheet footer: fixed order, variants and wording. */
interface Props {
  /** The request in progress: spinner on that button, both disabled. */
  processing?: 'approve' | 'reject' | null
  /** Blocks approve only, e.g. until a role is selected or while there is a conflict. */
  approveDisabled?: boolean
}

withDefaults(defineProps<Props>(), { processing: null, approveDisabled: false })
const emit = defineEmits<{ approve: []; reject: [] }>()
const { t } = useI18n()
</script>

<template>
  <Button
    variant="destructive"
    :loading="processing === 'reject'"
    :disabled="processing !== null"
    @click="emit('reject')"
  >
    {{ t('admin.reject') }}
  </Button>
  <Button
    variant="outline"
    :loading="processing === 'approve'"
    :disabled="processing !== null || approveDisabled"
    @click="emit('approve')"
  >
    {{ t('admin.approve') }}
  </Button>
</template>
