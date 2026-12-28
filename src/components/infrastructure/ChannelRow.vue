<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { Edit, Power, PowerOff, Trash2 } from 'lucide-vue-next'
import { ListRow, type ActionMenuItem, type ListRowField, type ListRowStatus } from '@/components/shared'
import { formatCommunicationChannelLabel, formatFrequency } from '@/lib/formatters'
import { stationActions } from '@/lib/station'
import { INACTIVE_TONE } from '@/lib/status-tones'
import type { CommunicationChannel } from '@/types/communication-channel'
import { DEFAULT_COUNTRY } from '@/types/location'

/**
 * Row wrapper for a communication channel (#182, D67).
 * Tapping opens `ChannelDetailSheet`; wide screens also get a "⋯" menu.
 */
interface Props {
  channel: CommunicationChannel
  canManage?: boolean
  branchName?: string
  branchCity?: string
  /** Set false on branch-scoped lists that do not mix branches. */
  showBranch?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  canManage: false,
  branchName: undefined,
  branchCity: undefined,
  showBranch: true,
})

const emit = defineEmits<{
  select: [channel: CommunicationChannel]
  edit: [channel: CommunicationChannel]
  delete: [channel: CommunicationChannel]
  toggleStatus: [channel: CommunicationChannel]
}>()

const { t } = useI18n()
const router = useRouter()

const c = computed(() => props.channel)

function formatTone(ctcss?: number | null, dcsCode?: string | null, dcsPolarity?: string | null): string | null {
  if (ctcss != null) return `${Number(ctcss)} Hz`
  const code = dcsCode?.trim()
  if (!code) return null
  const polarity = dcsPolarity?.trim()?.toUpperCase()
  return `D${code}${polarity === 'N' || polarity === 'I' ? polarity : ''}`
}

const band = computed(() => {
  if (c.value.type !== 'vhf_uhf_repeater') return null
  const raw = c.value.rxFrequency ?? c.value.txFrequency
  if (raw == null) return null
  const freq = Number(raw)
  if (freq >= 144 && freq <= 148) return 'VHF (2m)'
  if (freq >= 430 && freq <= 440) return 'UHF (70cm)'
  if (freq >= 50 && freq <= 54) return '6m'
  if (freq >= 1240 && freq <= 1300) return '23cm'
  return null
})

const aprsStationType = computed(() => {
  if (c.value.type !== 'aprs') return null
  const types: string[] = []
  if (c.value.aprsIsIgate) types.push('IGate')
  if (c.value.aprsIsDigipeater) types.push('Digipeater')
  return types.length > 0 ? types.join(' + ') : null
})

const typeLabel = computed(() => {
  if (c.value.type === 'vhf_uhf_repeater' && band.value) {
    const suffix = t('communicationChannels.types.vhf_uhf_repeater').split(' ').pop()
    if (c.value.repeaterMode === 'digital') return `${band.value} DMR`
    if (c.value.repeaterMode === 'mixed') return `${band.value} ${suffix} + DMR`
    return `${band.value} ${suffix}`
  }
  if (c.value.type === 'aprs' && aprsStationType.value) {
    return `APRS ${aprsStationType.value}`
  }
  return t(`communicationChannels.types.${c.value.type}`)
})

const title = computed(() => {
  if (c.value.isPersonal) return c.value.stationCallSign ?? ''
  if (c.value.type === 'echolink') {
    return (
      c.value.echolinkName?.trim() ||
      (c.value.echolinkNode?.trim() ? t('list.node', { number: c.value.echolinkNode.trim() }) : t('communicationChannels.types.echolink'))
    )
  }
  if (c.value.type === 'vhf_uhf_repeater') {
    return (
      c.value.location?.trim() ||
      formatCommunicationChannelLabel({ communicationChannel: c.value }) ||
      t('communicationChannels.types.vhf_uhf_repeater')
    )
  }
  return c.value.location?.trim() || typeLabel.value
})

const subtitle = computed(() => {
  if (c.value.isPersonal) return `${typeLabel.value} · ${t('station.personal')}`
  const district = c.value.district?.trim()
  const channelCity = c.value.city?.trim()
  const country = c.value.country?.trim()
  const isAbroad = !!country && country !== DEFAULT_COUNTRY
  const branchCity = props.branchCity ?? c.value.branch?.city
  const province = channelCity || (isAbroad ? '' : branchCity?.trim())
  const area = [province, district].filter(Boolean).join(' / ')
  const place = isAbroad ? [area, country].filter(Boolean).join(', ') : area
  const branchLabel = props.showBranch ? (props.branchName ?? c.value.branch?.name)?.trim() : undefined

  return [typeLabel.value, place, branchLabel].filter(Boolean).join(' · ')
})

const fields = computed<ListRowField[]>(() => {
  let frequencyValue = '—'
  if (c.value.type === 'vhf_uhf_repeater') {
    const freq = formatFrequency(c.value.txFrequency) ?? formatFrequency(c.value.rxFrequency)
    if (freq) frequencyValue = `${freq} MHz`
  } else if (c.value.type === 'echolink') {
    const node = c.value.echolinkNode?.trim()
    if (node) frequencyValue = t('list.node', { number: node })
  } else if (c.value.type === 'aprs') {
    const freq = formatFrequency(c.value.aprsFrequency)
    if (freq) frequencyValue = `${freq} MHz`
  }

  let toneValue = '—'
  if (c.value.type === 'vhf_uhf_repeater') {
    toneValue =
      formatTone(c.value.rxCtcssTone, c.value.rxDcsCode, c.value.rxDcsPolarity) ??
      formatTone(c.value.txCtcssTone, c.value.txDcsCode, c.value.txDcsPolarity) ??
      '—'
  }

  return [
    { label: t('list.field.frequency'), value: frequencyValue, priority: 1 },
    { label: t('list.field.tone'), value: toneValue, priority: 2 },
  ]
})

const status = computed<ListRowStatus[]>(() =>
  c.value.isActive ? [] : [{ label: t('list.value.inactive'), tone: INACTIVE_TONE }],
)

const menu = computed<ActionMenuItem[]>(() => {
  if (c.value.isPersonal) return stationActions(c.value, t, router, () => emit('toggleStatus', c.value))
  const items: ActionMenuItem[] = []
  if (props.canManage) {
    items.push({
      key: 'edit',
      label: t('common.edit'),
      icon: Edit,
      onSelect: () => emit('edit', c.value),
    })
    items.push(
      c.value.isActive
        ? {
            key: 'deactivate',
            label: t('communicationChannels.deactivate'),
            icon: PowerOff,
            destructive: true,
            onSelect: () => emit('toggleStatus', c.value),
          }
        : {
            key: 'activate',
            label: t('communicationChannels.activate'),
            icon: Power,
            onSelect: () => emit('toggleStatus', c.value),
          },
    )
    items.push({
      key: 'delete',
      label: t('common.delete'),
      icon: Trash2,
      destructive: true,
      onSelect: () => emit('delete', c.value),
    })
  }
  return items
})
</script>

<template>
  <ListRow
    :title="title"
    :subtitle="subtitle"
    :fields="fields"
    :status="status"
    :menu="menu"
    clickable
    @select="emit('select', c)"
  />
</template>
