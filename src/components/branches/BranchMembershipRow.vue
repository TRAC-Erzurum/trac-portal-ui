<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ListRow, RowLinkButton } from '@/components/shared'
import type { Tone } from '@/lib/tone'

/** Row of a branch membership (#182, D67). Only `pending` and `rejected` show a status (D56). */
interface Props {
  branchId: string
  branchName: string
  role: string
  globalRole?: string
  status?: string
}

const props = withDefaults(defineProps<Props>(), { globalRole: undefined, status: 'approved' })
const { t } = useI18n()

const roleLabel = computed(() => t(`roles.${props.globalRole === 'super_admin' ? 'super_admin' : props.role}`))
const exception = computed(() => {
  const tones: Record<string, Tone> = { pending: 'warning', rejected: 'danger' }
  const tone = tones[props.status]
  return tone ? [{ label: t(`list.value.${props.status}`), tone }] : []
})
</script>

<template>
  <ListRow :title="branchName" :subtitle="roleLabel" :status="exception">
    <template #actions>
      <RowLinkButton :to="`/branches/${branchId}`" :label="t('common.detail')" />
    </template>
  </ListRow>
</template>
