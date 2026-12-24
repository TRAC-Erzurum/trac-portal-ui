<script setup lang="ts">
import { Check, X } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'

/** The one approve/reject pair of the app: fixed order, variants, icons, size and wording. */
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
  <div class="flex items-center gap-2">
    <Button
      variant="outline"
      size="sm"
      :loading="processing === 'approve'"
      :disabled="processing !== null || approveDisabled"
      @click="emit('approve')"
    >
      <Check class="size-4" />
      {{ t('admin.approve') }}
    </Button>
    <Button
      variant="destructive"
      size="sm"
      :loading="processing === 'reject'"
      :disabled="processing !== null"
      @click="emit('reject')"
    >
      <X class="size-4" />
      {{ t('admin.reject') }}
    </Button>
  </div>
</template>
