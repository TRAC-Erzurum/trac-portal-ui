<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMediaQuery } from '@vueuse/core'
import { toast } from 'vue-sonner'
import { Calendar, Pause, Pencil, Play, Square, Trash2 } from 'lucide-vue-next'
import { type ActionMenuItem, ConfirmDialog, ListRow, type ListRowField } from '@/components/shared'
import SchedulerSheet from '@/components/nets/SchedulerSheet.vue'
import { useFormat } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { NET_SCHEDULER_STATUS_TONE } from '@/lib/status-tones'
import type { NetSchedulerStatus } from '@/types/net-scheduler'
import { getLastOccurrenceDate, getNextOccurrenceDate, resolveSchedulerName, type SchedulerForResolve } from '@/lib/scheduler-name'

interface Scheduler extends SchedulerForResolve { id: string; status?: NetSchedulerStatus }
/** `editable`: the user may manage plans; without it the row is read-only. */
const props = withDefaults(defineProps<{ scheduler: Scheduler; editable?: boolean }>(), { editable: false })
const emit = defineEmits<{ edit: []; updated: [] }>()
const { t, locale } = useI18n()
const { date } = useFormat()
const isWide = useMediaQuery('(min-width: 1024px)')

const state = computed<NetSchedulerStatus>(() => props.scheduler.status ?? 'active')
const status = computed(() => state.value === 'active' ? [] : [{ label: t(`scheduler.status${state.value === 'paused' ? 'Paused' : 'Ended'}`), tone: NET_SCHEDULER_STATUS_TONE[state.value] }])
const recurrenceKey = computed(() => props.scheduler.recurrence === 'one_time' ? 'oneTime' : props.scheduler.recurrence)
const nextDate = computed(() => getNextOccurrenceDate(props.scheduler) ?? getLastOccurrenceDate(props.scheduler))
const name = computed(() => resolveSchedulerName(props.scheduler, nextDate.value, locale.value === 'tr' ? 'tr' : 'en'))
const branchLabel = computed(() => [props.scheduler.callSign ?? props.scheduler.branchCallSign?.callSign, props.scheduler.branch?.name].filter(Boolean).join(' · '))
const subtitle = computed(() => `${t(`scheduler.${recurrenceKey.value}`)} · ${branchLabel.value}`)
const time = computed(() => props.scheduler.scheduledTime?.slice(0, 5) ?? '20:00')
const period = computed(() => {
  const { startDate, endDate } = props.scheduler
  return [startDate, endDate].filter(Boolean).map((d) => date(d!)).join(' – ') || '—'
})
const periodField = computed<ListRowField>(() => ({ label: t('list.sched.period'), value: `${period.value} ${time.value}`, width: 'lg' }))
const operatorField = computed<ListRowField>(() => ({ label: t('list.field.operator'), value: props.scheduler.operator?.callSign || '—', priority: 2 }))
// Past plans have no next net, so they show their date range instead.
const fields = computed<ListRowField[]>(() => [
  state.value === 'active'
    ? { label: t('list.field.next'), value: `${date(nextDate.value)} ${time.value}` }
    : periodField.value,
  operatorField.value,
])
const sheetFields = computed(() => state.value === 'active' ? [...fields.value, periodField.value] : fields.value)

type PendingAction = 'pause' | 'resume' | 'end' | 'delete'
const pendingAction = ref<PendingAction | null>(null)
const isActionBusy = ref(false)
const sheetOpen = ref(false)

const actions = computed<ActionMenuItem[]>(() => {
  if (!props.editable) return []
  const items: ActionMenuItem[] = []
  if (state.value !== 'ended') items.push({ key: 'edit', label: t('common.edit'), icon: Pencil, onSelect: () => emit('edit') })
  if (state.value === 'active') items.push({ key: 'pause', label: t('scheduler.pause'), icon: Pause, onSelect: () => { pendingAction.value = 'pause' } })
  if (state.value === 'paused') items.push({ key: 'resume', label: t('scheduler.resume'), icon: Play, onSelect: () => { pendingAction.value = 'resume' } })
  if (state.value !== 'ended') items.push({ key: 'end', label: t('scheduler.end'), icon: Square, onSelect: () => { pendingAction.value = 'end' } })
  items.push({ key: 'delete', label: t('common.delete'), icon: Trash2, destructive: true, onSelect: () => { pendingAction.value = 'delete' } })
  return items
})

// The wide menu also opens the sheet for the planned nets; in the sheet they are already listed.
const menu = computed<ActionMenuItem[]>(() => {
  if (!props.editable || state.value !== 'active') return actions.value
  const planned = { key: 'planned', label: t('scheduler.plannedNets'), icon: Calendar, onSelect: () => { sheetOpen.value = true } }
  return [...actions.value.slice(0, 1), planned, ...actions.value.slice(1)]
})

const opensSheet = computed(() => props.editable && !isWide.value)

const runAction = async () => {
  const action = pendingAction.value
  if (!action || isActionBusy.value) return
  isActionBusy.value = true
  const id = props.scheduler.id
  try {
    if (action === 'pause') await api.patch(`/net-schedulers/${id}`, { isActive: false })
    else if (action === 'resume') await api.patch(`/net-schedulers/${id}`, { isActive: true })
    else if (action === 'end') await api.post(`/net-schedulers/${id}/end`)
    else await api.delete(`/net-schedulers/${id}`)
    toast.success(t(`scheduler.${action}Success`))
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isActionBusy.value = false
    pendingAction.value = null
    // Also after a failure: the plan state may have changed under us (e.g. already ended).
    emit('updated')
  }
}
</script>

<template>
  <div>
    <ListRow
      :title="name"
      :subtitle="subtitle"
      :status="status"
      :fields="fields"
      :clickable="opensSheet"
      :menu="menu"
      :dimmed="state === 'ended'"
      @select="sheetOpen = true"
    />

    <template v-if="editable">
      <SchedulerSheet
        v-model:open="sheetOpen"
        :scheduler-id="scheduler.id"
        :title="name"
        :description="subtitle"
        :fields="sheetFields"
        :show-planned="state === 'active'"
        :end-date="scheduler.endDate"
        :actions="actions"
      />
      <ConfirmDialog
        :open="pendingAction !== null"
        :title="pendingAction ? t(`scheduler.${pendingAction}ConfirmTitle`) : ''"
        :description="pendingAction ? t(`scheduler.${pendingAction}ConfirmDescription`) : ''"
        :confirm-label="pendingAction ? t(`scheduler.${pendingAction}`) : ''"
        :destructive="pendingAction === 'delete' || pendingAction === 'end'"
        :loading="isActionBusy"
        @update:open="pendingAction = null"
        @confirm="runAction"
      />
    </template>
  </div>
</template>
