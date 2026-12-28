<script setup lang="ts">
import { computed } from 'vue'
import { EyeOff } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'
import { ListRow, StatusBadge } from '@/components/shared'
import { useAprs, useFormat } from '@/composables'
import { EQUIPMENT_EXCEPTION_TONE } from '@/lib/status-tones'

interface EquipmentItem {
  id: string
  label?: string
  category: { name: string; parent?: { name: string; parent?: any } }
  status: { name: string; isDefault?: boolean }
  quantity?: number
  isVisible: boolean
  ownerName?: string
}

const props = defineProps<{ equipment: EquipmentItem; ownerShown?: boolean }>()
const emit = defineEmits<{ select: [id: string] }>()
const { t } = useI18n()
const { dateTime } = useFormat()
const { pairedDevice } = useAprs()
// Only the caller's own devices are known, so other users see nothing.
const aprsDevice = computed(() => pairedDevice(props.equipment.id))
const parts = computed(() => {
  const names: string[] = []
  let current: any = props.equipment.category
  while (current) { names.unshift(current.name); current = current.parent }
  return names
})
const exceptional = computed(() => props.equipment.status?.isDefault === false)
</script>

<template>
  <ListRow :title="equipment.label || equipment.category.name" :subtitle="parts.join(' › ')" clickable
    :fields="[{ label: t('list.field.quantity'), value: equipment.quantity ?? 1, numeric: true, priority: 1 }, ...(ownerShown ? [{ label: t('list.field.owner'), value: equipment.ownerName || '—', priority: 2 as const }] : []), ...(aprsDevice ? [{ label: t('aprs.lastHeard'), value: aprsDevice.lastHeardAt ? dateTime(aprsDevice.lastHeardAt) : t('aprs.neverHeard'), width: 'lg' as const }] : [])]"
    :status="exceptional ? [{ label: equipment.status.name, tone: EQUIPMENT_EXCEPTION_TONE }] : []"
    @select="emit('select', equipment.id)">
    <template #title-suffix>
      <EyeOff v-if="!equipment.isVisible" class="size-4 text-muted-foreground" aria-hidden="true" />
      <StatusBadge v-if="aprsDevice" size="sm" class="shrink-0">
        {{ aprsDevice.ssid === '0' ? t('aprs.badge') : t('aprs.badgeSsid', { ssid: aprsDevice.ssid }) }}
      </StatusBadge>
    </template>
  </ListRow>
</template>
