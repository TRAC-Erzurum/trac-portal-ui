<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ListRow } from '@/components/shared'
import { NET_STATUS_TONE } from '@/lib/status-tones'
import type { NetStatus } from '@/types/net'

interface Props {
  id: string
  name: string
  dateTime: string
  branchLabel: string
  attendeeCount: number
  operatorCallSign?: string
  status: NetStatus
}
const props = defineProps<Props>()
const { t } = useI18n()
const status = computed(() => props.status === 'completed' ? [] : [{
  label: t(`nets.status${props.status[0]!.toUpperCase()}${props.status.slice(1)}`),
  tone: NET_STATUS_TONE[props.status],
}])
</script>

<template>
  <ListRow
    :title="name"
    :subtitle="`${dateTime} · ${branchLabel}`"
    :to="`/nets/${id}`"
    :status="status"
    :fields="[
      { label: t('list.field.attendees'), value: attendeeCount, numeric: true },
      { label: t('list.field.operator'), value: operatorCallSign || '—', priority: 2 },
    ]"
  />
</template>
