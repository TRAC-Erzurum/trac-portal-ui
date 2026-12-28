<script setup lang="ts">
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter } from 'vue-router'
import { Edit, ExternalLink, MapPin, Mountain, Power, PowerOff, Trash2 } from 'lucide-vue-next'
import { ActionMenu, DetailSheet, SectionHeader, StatusBadge, type ActionMenuItem } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { buildUsageBlock } from '@/lib/channel-usage'
import { formatCommunicationChannelLabel } from '@/lib/formatters'
import { getMapLocatorUrl, WGS84ToMaidenhead } from '@/lib/maidenhead'
import { useAprs } from '@/composables'
import { stationActions, stationRoles } from '@/lib/station'
import { INACTIVE_TONE } from '@/lib/status-tones'
import type { Tone } from '@/lib/tone'
import type { CommunicationChannel, CommunicationChannelType } from '@/types/communication-channel'
import { DEFAULT_COUNTRY } from '@/types/location'

/**
 * Detail sheet for a communication channel (#182, D55, D67).
 * Shows the channel facts, location and description, management actions and the usage block (#210).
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
}>()

const { t } = useI18n()
const router = useRouter()

const TYPE_BADGE_TONE: Record<CommunicationChannelType, Tone> = {
  vhf_uhf_repeater: 'info',
  echolink: 'success',
  aprs: 'high',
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
  if (c.value.isPersonal) return stationRoles(c.value.aprsIsIgate, c.value.aprsIsDigipeater) || null
  const types: string[] = []
  if (c.value.aprsIsIgate) types.push('IGate')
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

const resolvedBranchName = computed(() => props.branchName ?? c.value?.branch?.name)
const description = computed(() =>
  c.value?.isPersonal ? `${typeLabel.value} · ${t('station.personal')}` : resolvedBranchName.value || undefined,
)
const resolvedBranchCity = computed(() => props.branchCity ?? c.value?.branch?.city)

const repeaterMode = computed(() =>
  c.value?.repeaterMode ? t(`communicationChannels.repeaterModes.${c.value.repeaterMode}`) : null,
)

const aprsIgateMode = computed(() => {
  const mode = c.value?.aprsIsIgate ? c.value.aprsIgateMode : null
  return mode === 'rx_only' || mode === 'tx_rx' ? t(`communicationChannels.aprsIgateModes.${mode}`) : null
})

const usage = computed(() => (c.value ? buildUsageBlock(c.value, t) : []))

const { refresh: refreshAprs, lastHeardSquare } = useAprs()

watch(
  () => props.open && c.value?.type === 'aprs',
  (show) => {
    if (show) void refreshAprs()
  },
  { immediate: true },
)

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
  const station = c.value
  if (station?.isPersonal) {
    return stationActions(station, t, router, () => {
      emit('update:open', false)
      emit('toggleStatus', station)
    })
  }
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
</script>

<template>
  <DetailSheet
    :open="props.open"
    :title="title"
    :description="description"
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

      <dl v-if="c.type === 'vhf_uhf_repeater'" class="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        <div v-if="repeaterMode">
          <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.repeaterMode') }}</dt>
          <dd class="font-medium">{{ repeaterMode }}</dd>
        </div>
        <div v-if="c.brand?.trim()">
          <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.brand') }}</dt>
          <dd class="font-medium">{{ c.brand.trim() }}</dd>
        </div>
        <div v-if="c.dmrRepeaterId != null && c.repeaterMode !== 'analog'">
          <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.dmrRepeaterId') }}</dt>
          <dd class="font-medium tabular-nums">{{ c.dmrRepeaterId }}</dd>
        </div>
      </dl>

      <dl v-else-if="c.type === 'echolink' && c.echolinkName?.trim()" class="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        <div>
          <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.echolinkName') }}</dt>
          <dd class="font-medium wrap-anywhere">{{ c.echolinkName.trim() }}</dd>
        </div>
      </dl>

      <dl v-else-if="c.type === 'aprs'" class="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        <div v-if="aprsStationType">
          <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.aprsStationType') }}</dt>
          <dd class="font-medium">{{ aprsStationType }}</dd>
        </div>
        <div v-if="aprsIgateMode">
          <dt class="text-xs text-muted-foreground">{{ t('communicationChannels.aprsIgateMode') }}</dt>
          <dd class="font-medium">{{ aprsIgateMode }}</dd>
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

      <template v-if="usage.length">
        <Separator />
        <div class="space-y-4">
          <div v-for="(section, index) in usage" :key="index" class="space-y-3">
            <SectionHeader v-if="section.heading" size="sm" as="h3" :title="section.heading" class="mb-0" />
            <p v-if="section.text" class="text-sm">{{ section.text }}</p>
            <dl v-if="section.rows.length" class="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
              <div v-for="row in section.rows" :key="row.label">
                <dt class="text-xs text-muted-foreground">{{ row.label }}</dt>
                <dd class="font-medium tabular-nums wrap-anywhere">{{ row.value }}</dd>
              </div>
            </dl>
          </div>
          <RouterLink
            v-if="c.type === 'aprs' && lastHeardSquare"
            :to="{ name: 'map', query: { locator: lastHeardSquare } }"
            class="inline-block text-sm font-medium text-primary underline underline-offset-4"
          >
            {{ t('communicationChannels.usage.lastPosition') }}
          </RouterLink>
        </div>
      </template>
    </template>

    <template #footer="{ close }">
      <Button variant="outline" @click="close">
        {{ t('common.close') }}
      </Button>
    </template>
  </DetailSheet>
</template>
