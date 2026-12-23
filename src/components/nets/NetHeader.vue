<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Award, Building2, Clock, Play, Radio, Settings, Square, TowerControl, Trash2, Users, XCircle } from 'lucide-vue-next'
import { ActionMenu, type ActionMenuItem } from '@/components/shared'
import { useDateFormat } from '@/composables'
import { formatCommunicationChannelLabel } from '@/lib/formatters'
import { NET_STATUS_TONE } from '@/lib/status-tones'
import { TONE_DOT_CLASS } from '@/lib/tone'
import type { NetStatus } from '@/types/net'

interface Operator {
  id: string
  callSign: string
  fullName?: string
  user?: {
    id: string
  }
}

interface NetCommunicationChannel {
  id: string
  communicationChannelId?: string
  isSimplexAdHoc?: boolean
  simplexFrequency?: string
  communicationChannel?: {
    id: string
    type: string
    txFrequency?: number | null
    rxFrequency?: number | null
    echolinkNode?: string | null
    echolinkName?: string | null
  }
}

interface Net {
  id: string
  name: string
  startedAt?: string
  endedAt?: string
  attendeeCount: number
  totalDurationMinutes?: number
  operator: Operator
  operatorCallSign?: string | null
  callSign?: string | null
  branch?: {
    id: string
    name: string
    isHeadquarters?: boolean
  }
  branchCallSign?: {
    id: string
    callSign: string
    isDefault: boolean
  }
  certificateTemplate?: {
    id: string
    name: string
  } | null
  communicationChannels?: NetCommunicationChannel[]
}

interface Props {
  net: Net
  canManage: boolean
  /** Çevrim silme: yalnız şube yöneticisi / başkan / süper admin (çevrim operatörü değil). */
  canDelete?: boolean
  isAdmin: boolean
  attendeesCount: number
  isExporting?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  canDelete: false,
})

const emit = defineEmits<{
  start: [addOperatorAsAttendee: boolean]
  end: []
  edit: []
  delete: []
  exportExcel: []
  exportPdf: []
  exportPng: []
  exportCertificates: []
  shareReport: []
}>()

const { t } = useI18n()
const { formatDateTime, formatTime } = useDateFormat()

const netStatus = computed<NetStatus>(() => {
  if (props.net.endedAt && !props.net.startedAt) return 'cancelled'
  if (props.net.endedAt) return 'completed'
  if (props.net.startedAt) return 'active'
  return 'pending'
})

const statusDotClass = computed(() => TONE_DOT_CLASS[NET_STATUS_TONE[netStatus.value]])

const statusLabel = computed(() => {
  if (netStatus.value === 'pending') return t('netDetail.statusPending')
  if (netStatus.value === 'active') return t('netDetail.statusActive')
  if (netStatus.value === 'cancelled') return t('netDetail.statusCancelled')
  return t('netDetail.statusCompleted')
})

const headerActions = computed<ActionMenuItem[]>(() => {
  const actions: ActionMenuItem[] = []
  const status = netStatus.value
  const running = (status === 'pending' || status === 'active') && !props.net.endedAt
  if (props.canManage && status === 'pending' && !props.net.endedAt) {
    actions.push(
      { key: 'start-with-operator', label: t('netDetail.startWithOperator'), icon: Play, onSelect: () => emit('start', true) },
      { key: 'start-without-operator', label: t('netDetail.startWithoutOperator'), icon: Play, onSelect: () => emit('start', false) },
    )
  }
  if (props.canManage && running) {
    actions.push(status === 'pending'
      ? { key: 'cancel', label: t('netDetail.cancel'), icon: XCircle, onSelect: () => emit('end') }
      : { key: 'end', label: t('netDetail.end'), icon: Square, onSelect: () => emit('end') })
  }
  if (props.canManage && status !== 'cancelled') {
    actions.push({ key: 'edit', label: t('common.edit'), icon: Settings, onSelect: () => emit('edit') })
  }
  if (props.canDelete) {
    actions.push({ key: 'delete', label: t('netDetail.deleteNet'), icon: Trash2, destructive: true, onSelect: () => emit('delete') })
  }
  return actions
})


const dateTimeRange = computed(() => {
  const net = props.net
  if (!net.startedAt && net.endedAt) {
    return t('netDetail.cancelledAt', { date: formatDateTime(net.endedAt) })
  }
  if (!net.startedAt) return ''
  const startStr = formatDateTime(net.startedAt)
  if (!net.endedAt) return startStr
  const startDate = net.startedAt.split('T')[0]
  const endDate = net.endedAt.split('T')[0]
  if (startDate === endDate) {
    return `${startStr} – ${formatTime(net.endedAt)}`
  }
  return `${startStr} – ${formatDateTime(net.endedAt)}`
})

const formatDuration = (net: Net) => {
  const totalMinutes =
    net.totalDurationMinutes != null && net.totalDurationMinutes > 0
      ? net.totalDurationMinutes
      : net.startedAt
        ? Math.floor(
            ((net.endedAt ? new Date(net.endedAt) : new Date()).getTime() -
              new Date(net.startedAt).getTime()) /
              60000,
          )
        : 0
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${minutes}m`
}

</script>

<template>
  <div class="flex flex-col sm:flex-row gap-4 sm:gap-6">
    <div class="flex justify-center sm:justify-start shrink-0">
      <div class="h-24 w-24 rounded-lg border border-border bg-muted/30 flex items-center justify-center overflow-hidden">
        <Radio class="h-12 w-12 text-muted-foreground" />
      </div>
    </div>
    <div class="flex-1 min-w-0 space-y-3">
      <div class="flex items-start justify-between gap-4">
        <div class="flex items-center gap-2 min-w-0 flex-wrap">
          <span v-if="netStatus === 'active'" class="relative flex h-3 w-3 shrink-0" :title="statusLabel">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" :class="statusDotClass" />
            <span class="relative inline-flex rounded-full h-3 w-3" :class="statusDotClass" />
          </span>
          <span v-else class="relative flex h-3 w-3 shrink-0 rounded-full" :class="statusDotClass" :title="statusLabel" />
          <h1 class="text-2xl font-bold min-w-0 truncate">{{ net.name }}</h1>
          <span class="text-lg text-muted-foreground shrink-0">· {{ statusLabel }}</span>
        </div>
        <ActionMenu :actions="headerActions" :visible="2" />
      </div>
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span v-if="dateTimeRange" class="flex items-center gap-2">
          <Clock class="h-4 w-4 shrink-0" />
          {{ dateTimeRange }}
        </span>
        <span class="flex items-center gap-2">
          <Radio class="h-4 w-4 shrink-0" />
          {{ net.operatorCallSign ?? net.operator?.callSign }}
        </span>
        <span class="flex items-center gap-2">
          <Users class="h-4 w-4 shrink-0" />
          {{ net.attendeeCount }} {{ t('nets.attendees') }}
        </span>
        <span v-if="net.startedAt" class="flex items-center gap-2">
          <Clock class="h-4 w-4 shrink-0" />
          {{ formatDuration(net) }}
        </span>
      </div>
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span v-if="net.branch" class="flex items-center gap-2">
          <Building2 class="h-4 w-4 shrink-0" />
          <span class="font-medium text-foreground">
            <span v-if="net.callSign || net.branchCallSign" class="font-mono text-primary">{{ net.callSign ?? net.branchCallSign?.callSign }}</span>
            <span v-if="net.callSign || net.branchCallSign" class="mx-1.5 text-muted-foreground">·</span>
            <span>{{ net.branch.name }}</span>
          </span>
        </span>
        <span v-if="net.communicationChannels && net.communicationChannels.length > 0" class="flex items-center gap-2">
          <TowerControl class="h-4 w-4 shrink-0" />
          <span class="font-medium text-foreground">
            <template v-for="(channel, idx) in net.communicationChannels" :key="channel.id">
              <template v-if="idx > 0"> · </template>
              {{ formatCommunicationChannelLabel(channel) }}
            </template>
          </span>
        </span>
        <span v-if="net.certificateTemplate" class="flex items-center gap-2" :title="t('certificates.template')">
          <Award class="h-4 w-4 shrink-0" />
          <span class="font-medium text-foreground">{{ net.certificateTemplate.name }}</span>
        </span>
      </div>
    </div>
    <div v-if="$slots.certificate" class="hidden lg:block shrink-0 w-52 xl:w-60">
      <slot name="certificate" />
    </div>
  </div>
</template>
