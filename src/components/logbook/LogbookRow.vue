<script setup lang="ts">
import { ListRow } from '@/components/shared'
import { formatFrequency } from '@/lib/formatters'
import type { LogbookItem } from '@/types/logbook'

defineProps<{ item: LogbookItem; dateTime: string }>()
const emit = defineEmits<{ select: [item: LogbookItem] }>()
</script>

<template>
  <ListRow :title="item.counterpartCallSign" :subtitle="`${dateTime}${item.netName ? ` · ${item.netName}` : ''}`" clickable
    :fields="[
      { label: 'BANT', value: item.band || '—', priority: 1 },
      { label: 'MOD', value: item.mode ? `${item.mode}${item.submode ? ` (${item.submode})` : ''}` : '—', priority: 1 },
      { label: 'RST', value: `${item.rstSent || '—'} / ${item.rstRcvd || '—'}`, priority: 1 },
      { label: 'FREKANS', value: item.frequencyMhz != null ? `${formatFrequency(item.frequencyMhz)} MHz` : '—', priority: 3 },
    ]"
    :status="item.status === 'UNCONFIRMED' ? [{ label: $t('logbook.statusUnconfirmed'), tone: 'warning' }] : []"
    @select="emit('select', item)" />
</template>
