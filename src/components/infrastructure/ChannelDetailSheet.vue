<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Edit, ExternalLink, MapPin, Mountain, Power, PowerOff, Trash2 } from 'lucide-vue-next'
import { ActionMenu, DetailSheet, SectionHeader, StatusBadge, type ActionMenuItem } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { formatCommunicationChannelLabel, formatFrequency } from '@/lib/formatters'
import { getMapLocatorUrl, WGS84ToMaidenhead } from '@/lib/maidenhead'
import { INACTIVE_TONE } from '@/lib/status-tones'
import type { Tone } from '@/lib/tone'
import type { CommunicationChannel, CommunicationChannelType } from '@/types/communication-channel'
import { DEFAULT_COUNTRY } from '@/types/location'

/**
 * Detail sheet for a communication channel (#182, D55, D67).
 * Shows all technical, location and description fields plus management and tutorial actions.
 */
interface Props {
  open: boolean
  channel: CommunicationChannel | null
  canManage?: boolean
  branchName?: string
  branchCity?: string
}

const props = withDefaults(defineProps<Props>(), {
  canManage: false,
  branchName: undefined,
  branchCity: undefined,
})

const emit = defineEmits<{
  'update:open': [value: boolean]
  edit: [channel: CommunicationChannel]
  delete: [channel: CommunicationChannel]
  toggleStatus: [channel: CommunicationChannel]
  openTutorial: [channel: CommunicationChannel]
}>()

const { t } = useI18n()

const TYPE_BADGE_TONE: Record<CommunicationChannelType, Tone> = {
  vhf_uhf_repeater: 'info',
  echolink: 'success',
  aprs: 'high',
}

function formatTone(ctcss?: number | null, dcsCode?: string | null, dcsPolarity?: string | null): string | null {
  if (ctcss != null) return `${Number(ctcss)} Hz`
  const code = dcsCode?.trim()
  if (!code) return null
  const polarity = dcsPolarity?.trim()?.toUpperCase()
  return `D${code}${polarity === 'N' || polarity === 'I' ? polarity : ''}`
}

const c = computed(() => props.channel)

const band = computed(() => {
  if (!c.value || c.value.type !== 'vhf_uhf_repeater') return null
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
  if (!c.value || c.value.type !== 'aprs') return null
  const types: string[] = []
  if (c.value.aprsIsIgate) types.push(c.value.aprsIgateMode === 'tx_rx' ? 'IGate (TX/RX)' : 'IGate (RX)')
  if (c.value.aprsIsDigipeater) types.push(c.value.aprsDigipeaterType === 'wide' ? 'Digipeater (Wide)' : 'Digipeater (Fill-in)')
  return types.length > 0 ? types.join(' · ') : null
})

const typeLabel = computed(() => {
  if (!c.value) return ''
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
  if (!c.value) return ''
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

const resolvedBranchName = computed(() => props.branchName ?? c.value?.branch?.name)
const resolvedBranchCity = computed(() => props.branchCity ?? c.value?.branch?.city)

const isDigital = computed(() => c.value?.repeaterMode === 'digital' || c.value?.repeaterMode === 'mixed')

const dmrNetworkLabel = computed(() => {
  const network = c.value?.dmrNetwork
  if (!network) return null
  const labels: Record<string, string> = {
    brandmeister: 'BrandMeister',
    tgif: 'TGIF',
    freedmr: 'FreeDMR',
    other: t('common.other'),
  }
  return labels[network] || network
})

const repeaterDetails = computed(() => {
  if (!c.value || c.value.type !== 'vhf_uhf_repeater') return null
  const txFreq = formatFrequency(c.value.txFrequency)
  const rxFreq = formatFrequency(c.value.rxFrequency)
  const txTone = formatTone(c.value.txCtcssTone, c.value.txDcsCode, c.value.txDcsPolarity)
  const rxTone = formatTone(c.value.rxCtcssTone, c.value.rxDcsCode, c.value.rxDcsPolarity)
  const offset = c.value.offset?.trim() || null
  const brand = c.value.brand?.trim() || null
  const mode = c.value.repeaterMode ? t(`communicationChannels.repeaterModes.${c.value.repeaterMode}`) : null

  return { txFreq, rxFreq, txTone, rxTone, offset, brand, mode }
})

const locationText = computed(() => {
  if (!c.value) return ''
  const parts: string[] = []
  if (c.value.location?.trim()) parts.push(c.value.location.trim())
  const district = c.value.district?.trim()
  const channelCity = c.value.city?.trim()
  const country = c.value.country?.trim()
  const isAbroad = !!country && country !== DEFAULT_COUNTRY
  if (district) parts.push(district)
  const province = channelCity || (isAbroad ? '' : resolvedBranchCity.value?.trim())
  if (province && (district || channelCity)) parts.push(province)
  if (isAbroad) parts.push(country)
  return parts.join(', ')
})

const mapLocatorUrl = computed(() => {
  if (!c.value || c.value.latitude == null || c.value.longitude == null) return null
  const lat = Number(c.value.latitude)
  const lng = Number(c.value.longitude)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  return getMapLocatorUrl(WGS84ToMaidenhead({ lat, lng }))
})

const hasLocationSection = computed(
  () => !!locationText.value || c.value?.altitude != null || !!c.value?.coverage?.trim() || !!mapLocatorUrl.value,
)

const headerActions = computed<ActionMenuItem[]>(() => {
  if (!c.value || !props.canManage) return []
  const channel = c.value
  return [
    {
      key: 'edit',
      label: t('common.edit'),
      icon: Edit,
      onSelect: () => {
        emit('update:open', false)
        emit('edit', channel)
      },
    },
    channel.isActive
      ? {
          key: 'deactivate',
          label: t('communicationChannels.deactivate'),
          icon: PowerOff,
          destructive: true,
          onSelect: () => {
            emit('update:open', false)
            emit('toggleStatus', channel)
          },
        }
      : {
          key: 'activate',
          label: t('communicationChannels.activate'),
          icon: Power,
          onSelect: () => {
            emit('update:open', false)
            emit('toggleStatus', channel)
          },
        },
    {
      key: 'delete',
      label: t('common.delete'),
      icon: Trash2,
      destructive: true,
      onSelect: () => {
        emit('update:open', false)
        emit('delete', channel)
      },
    },
  ]
})

function handleOpenTutorial() {
  if (!c.value) return
  const channel = c.value
  emit('update:open', false)
  emit('openTutorial', channel)
}
</script>

<template>
  <DetailSheet
    :open="props.open"
    :title="title"
    :description="resolvedBranchName || undefined"
    size="md"
    @update:open="emit('update:open', $event)"
  >
    <template v-if="headerActions.length" #header-actions>
      <ActionMenu :actions="headerActions" :visible="0" />
    </template>

    <template v-if="c">
      <div class="flex flex-wrap items-center gap-2">
        <StatusBadge :tone="TYPE_BADGE_TONE[c.type]">{{ typeLabel }}</StatusBadge>
        <StatusBadge v-if="!c.isActive" :tone="INACTIVE_TONE">{{ t('list.value.inactive') }}</StatusBadge>
      </div>

      <template v-if="c.type === 'vhf_uhf_repeater' && repeaterDetails">
        <dl class="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
          <div v-if="repeaterDetails.txFreq">
            <dt class="text-xs text-muted-foreground">TX · {{ t('communicationChannels.txLabel') }}</dt>
            <dd class="font-medium tabular-nums">
              {{ repeaterDetails.txFreq }} MHz
              <span v-if="repeaterDetails.txTone" class="text-sm font-normal text-muted-foreground">
                · {{ repeaterDetails.txTone }}
              </span>
            </dd>
          </div>
          <div v-if="repeaterDetails.rxFreq">
            <dt class="text-xs text-muted-foreground">RX · {{ t('communicationChannels.rxLabel') }}</dt>
            <dd class="font-medium tabular-nums">
              {{ repeaterDetails.rxFreq }} MHz
              <span v-if="repeaterDetails.offset" class="text-sm font-normal text-muted-foreground">
                ({{ repeaterDetails.offset }})
              </span>
              <span v-if="repeaterDetails.rxTone" class="text-sm font-normal text-muted-foreground">
                · {{ repeaterDetails.rxTone }}
              </span>
            </dd>
          </div>
          <div v-if="repeaterDetails.mode">
            <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.repeaterMode') }}</dt>
            <dd class="font-medium">{{ repeaterDetails.mode }}</dd>
          </div>
          <div v-if="repeaterDetails.brand">
            <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.brand') }}</dt>
            <dd class="font-medium">{{ repeaterDetails.brand }}</dd>
          </div>
        </dl>

        <template v-if="isDigital && (dmrNetworkLabel || c.dmrColorCode != null || c.dmrRepeaterId != null || c.talkgroups?.length)">
          <Separator />
          <div class="space-y-3">
            <SectionHeader size="sm" as="h3" :title="t('communicationChannels.dmrSection')" class="mb-0" />
            <dl class="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
              <div v-if="dmrNetworkLabel">
                <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.dmrNetwork') }}</dt>
                <dd class="font-medium">{{ dmrNetworkLabel }}</dd>
              </div>
              <div v-if="c.dmrColorCode != null">
                <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.dmrColorCode') }}</dt>
                <dd class="font-medium tabular-nums">CC {{ c.dmrColorCode }}</dd>
              </div>
              <div v-if="c.dmrRepeaterId != null">
                <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.dmrRepeaterId') }}</dt>
                <dd class="font-medium tabular-nums">{{ c.dmrRepeaterId }}</dd>
              </div>
            </dl>

            <div v-if="c.talkgroups?.length" class="space-y-2">
              <p class="text-xs text-muted-foreground">{{ t('communicationChannels.talkgroups') }}</p>
              <div class="flex flex-wrap gap-1.5">
                <StatusBadge v-for="tg in c.talkgroups" :key="`${tg.talkgroupId}-${tg.timeslot}`" tone="neutral" size="sm">
                  TG{{ tg.talkgroupId }}{{ tg.talkgroupName ? ` · ${tg.talkgroupName}` : '' }} · TS{{ tg.timeslot }}
                </StatusBadge>
              </div>
            </div>
          </div>
        </template>
      </template>

      <dl v-else-if="c.type === 'echolink'" class="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        <div v-if="c.echolinkNode?.trim()">
          <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.echolinkNode') }}</dt>
          <dd class="font-medium tabular-nums">{{ c.echolinkNode.trim() }}</dd>
        </div>
        <div v-if="c.echolinkName?.trim()">
          <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.echolinkName') }}</dt>
          <dd class="font-medium wrap-anywhere">{{ c.echolinkName.trim() }}</dd>
        </div>
      </dl>

      <dl v-else-if="c.type === 'aprs'" class="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        <div v-if="c.aprsFrequency != null">
          <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.frequency') }}</dt>
          <dd class="font-medium tabular-nums">{{ formatFrequency(c.aprsFrequency) ?? c.aprsFrequency }} MHz</dd>
        </div>
        <div v-if="aprsStationType">
          <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.aprsStationType') }}</dt>
          <dd class="font-medium">{{ aprsStationType }}</dd>
        </div>
        <div v-if="c.aprsPath?.trim()">
          <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.aprsPath') }}</dt>
          <dd class="font-mono text-sm font-medium wrap-anywhere">{{ c.aprsPath.trim() }}</dd>
        </div>
        <div v-if="c.aprsServer?.trim()">
          <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.aprsServer') }}</dt>
          <dd class="text-sm font-medium wrap-anywhere">{{ c.aprsServer.trim() }}</dd>
        </div>
      </dl>

      <template v-if="c.description?.trim()">
        <Separator />
        <div class="space-y-1">
          <p class="text-xs text-muted-foreground">{{ t('communicationChannels.description') }}</p>
          <p class="text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">{{ c.description.trim() }}</p>
        </div>
      </template>

      <template v-if="hasLocationSection">
        <Separator />
        <dl class="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
          <div v-if="locationText">
            <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.location') }}</dt>
            <dd class="mt-0.5 flex items-start gap-1.5 font-medium">
              <MapPin class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span class="wrap-anywhere">{{ locationText }}</span>
            </dd>
          </div>
          <div v-if="c.altitude != null">
            <dt class="text-xs text-muted-foreground">{{ t('list.p6.altitude') }}</dt>
            <dd class="mt-0.5 flex items-center gap-1.5 font-medium tabular-nums">
              <Mountain class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>{{ c.altitude }} m</span>
            </dd>
          </div>
          <div v-if="c.coverage?.trim()">
            <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.coverage') }}</dt>
            <dd class="font-medium wrap-anywhere">{{ c.coverage.trim() }}</dd>
          </div>
          <div v-if="mapLocatorUrl" class="sm:col-span-2">
            <Button as-child variant="outline" size="sm">
              <a :href="mapLocatorUrl" target="_blank" rel="noopener noreferrer">
                <ExternalLink class="size-4" aria-hidden="true" />
                {{ t('map.showOnMap') }}
              </a>
            </Button>
          </div>
        </dl>
      </template>
    </template>

    <template #footer="{ close }">
      <Button v-if="c?.isActive" variant="outline" @click="handleOpenTutorial">
        {{ t('list.howToConnect') }}
      </Button>
      <Button variant="outline" @click="close">
        {{ t('common.close') }}
      </Button>
    </template>
  </DetailSheet>
</template>
