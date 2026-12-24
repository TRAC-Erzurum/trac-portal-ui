<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Pencil } from 'lucide-vue-next'
import { ListRow, type ActionMenuItem } from '@/components/shared'
import { useFormat } from '@/composables'
import { NET_SCHEDULER_STATUS_TONE } from '@/lib/status-tones'
import type { NetSchedulerStatus } from '@/types/net-scheduler'
import { getLastOccurrenceDate, getNextOccurrenceDate, resolveSchedulerName, type SchedulerForResolve } from '@/lib/scheduler-name'

interface Scheduler extends SchedulerForResolve { id: string; status?: NetSchedulerStatus }
const props = withDefaults(defineProps<{ scheduler: Scheduler; editable?: boolean }>(), { editable: false })
const emit = defineEmits<{ edit: [] }>()
const { t, locale } = useI18n()
const { date } = useFormat()
const status = computed(() => (props.scheduler.status ?? 'active') === 'active' ? [] : [{ label: t(`scheduler.status${props.scheduler.status === 'paused' ? 'Paused' : 'Ended'}`), tone: NET_SCHEDULER_STATUS_TONE[props.scheduler.status ?? 'active'] }])
const menu = computed<ActionMenuItem[]>(() => props.editable ? [{ key: 'edit', label: t('common.edit'), icon: Pencil, onSelect: () => emit('edit') }] : [])
const recurrenceKey = computed(() => props.scheduler.recurrence === 'one_time' ? 'oneTime' : props.scheduler.recurrence)
const nextDate = computed(() => getNextOccurrenceDate(props.scheduler) ?? getLastOccurrenceDate(props.scheduler))
const name = computed(() => resolveSchedulerName(props.scheduler, nextDate.value, locale.value === 'tr' ? 'tr' : 'en'))
const branchLabel = computed(() => [props.scheduler.branchCallSign?.callSign, props.scheduler.branch?.name].filter(Boolean).join(' · '))
</script>

<template>
  <ListRow
    :title="name"
    :subtitle="`${t(`scheduler.${recurrenceKey}`)} · ${branchLabel}`"
    :status="status"
    :fields="[
      { label: t('list.field.next'), value: `${date(nextDate)} ${scheduler.scheduledTime?.slice(0, 5) ?? '20:00'}` },
      { label: t('list.field.operator'), value: scheduler.operator?.callSign || '—', priority: 2 },
    ]"
    :menu="menu"
  />
</template>
