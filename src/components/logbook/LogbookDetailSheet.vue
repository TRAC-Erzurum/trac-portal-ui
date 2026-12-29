<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { DetailSheet, StatusBadge } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { LOGBOOK_ENTRY_STATUS_TONE } from '@/lib/status-tones'
import { formatFrequency } from '@/lib/formatters'
import type { LogbookItem } from '@/types/logbook'

const props = defineProps<{ open: boolean; item: LogbookItem | null; dateTime: (value: string) => string; statusLabel: (status: LogbookItem['status']) => string }>()
const emit = defineEmits<{ 'update:open': [value: boolean]; edit: [item: LogbookItem]; delete: [item: LogbookItem] }>()
const { t } = useI18n()
const title = computed(() => props.item?.counterpartCallSign ?? t('nav.logbook'))
</script>

<template>
  <DetailSheet :open="open" :title="title" @update:open="emit('update:open', $event)">
    <template v-if="item">
      <StatusBadge :tone="LOGBOOK_ENTRY_STATUS_TONE[item.status]">{{ statusLabel(item.status) }}</StatusBadge>
      <dl class="grid grid-cols-2 gap-4 text-sm">
        <div><dt class="text-muted-foreground">{{ t('logbook.colTime') }}</dt><dd>{{ dateTime(item.qsoAt) }}</dd></div>
        <div><dt class="text-muted-foreground">BANT</dt><dd>{{ item.band || '—' }}</dd></div>
        <div><dt class="text-muted-foreground">MOD</dt><dd>{{ item.mode || '—' }}<span v-if="item.submode"> ({{ item.submode }})</span></dd></div>
        <div><dt class="text-muted-foreground">FREKANS</dt><dd>{{ formatFrequency(item.frequencyMhz) ?? '—' }}<span v-if="item.frequencyMhz != null"> MHz</span></dd></div>
        <div><dt class="text-muted-foreground">RST</dt><dd>{{ item.rstSent || '—' }} / {{ item.rstRcvd || '—' }}</dd></div>
        <div v-if="item.netName"><dt class="text-muted-foreground">{{ t('logbook.colNet') }}</dt><dd>{{ item.netName }}</dd></div>
      </dl>
      <p v-if="item.comment" class="text-sm whitespace-pre-wrap">{{ item.comment }}</p>
    </template>
    <template #footer="{ close }">
      <Button v-if="item?.kind === 'entry' && item.status === 'UNCONFIRMED'" variant="destructive" @click="emit('delete', item)">{{ t('common.delete') }}</Button>
      <Button v-if="item?.kind === 'entry' && item.status === 'UNCONFIRMED'" variant="outline" @click="emit('edit', item)">{{ t('common.edit') }}</Button>
      <Button variant="outline" @click="close">{{ t('common.close') }}</Button>
    </template>
  </DetailSheet>
</template>
