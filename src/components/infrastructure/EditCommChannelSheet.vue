<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FormField, FormSheet } from '@/components/shared'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { formatFrequency } from '@/lib/formatters'
import type { CommunicationChannel } from '@/types/communication-channel'
import { DEFAULT_COUNTRY, emptyLocation, isSameLocation, toLocationPayload, type LocationValue } from '@/types/location'
import CommChannelFormFields from './CommChannelFormFields.vue'
import { CHANNEL_TYPE_OPTIONS } from './commChannelOptions'
import {
  useCommChannelForm,
  type DcsPolarity,
  type DigipeaterType,
  type DmrNetwork,
  type FrequencyInput,
  type IgateMode,
  type RepeaterMode,
} from './useCommChannelForm'

const props = defineProps<{
  open: boolean
  channel: CommunicationChannel
  branchCity?: string
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'updated': []
}>()

const { t } = useI18n()

const formatFreq = (val: number | string | undefined): string => formatFrequency(val) ?? ''

const parseFreq = (val: FrequencyInput): number | undefined => {
  const num = parseFloat(String(val ?? ''))
  return isNaN(num) ? undefined : num
}

const form = useCommChannelForm({
  frequency: { empty: '', parse: parseFreq, format: formatFreq },
  branchCity: () => props.branchCity ?? props.channel.branch?.city,
})
const {
  type,
  description,
  brand,
  location,
  place,
  altitude,
  coverage,
  waitForAltitude,
  rxFrequency,
  txFrequency,
  offset,
  offsetDisplay,
  isFrequencySyncPaused,
  txToneType,
  rxToneType,
  txCtcssTone,
  rxCtcssTone,
  txDcsCode,
  txDcsPolarity,
  rxDcsCode,
  rxDcsPolarity,
  repeaterMode,
  dmrColorCode,
  dmrNetwork,
  dmrRepeaterId,
  talkgroups,
  talkgroupsPayload,
  echolinkNode,
  echolinkName,
  aprsFrequency,
  aprsIsIgate,
  aprsIsDigipeater,
  aprsIgateMode,
  aprsDigipeaterType,
  aprsPath,
  aprsServer,
  showLocationFields,
  showRepeaterFields,
  showAnalogFields,
  showDmrFields,
  showEcholinkFields,
  showAprsFields,
  reset,
} = form

let initialPlace: LocationValue = emptyLocation()

const isLoading = ref(false)

const typeOption = computed(() => CHANNEL_TYPE_OPTIONS.find(opt => opt.value === type.value))

function parseOffset(offsetStr?: string): number | undefined {
  if (!offsetStr) return undefined
  const match = offsetStr.match(/([+-]?\d+(?:\.\d+)?)\s*kHz/i)
  return match && match[1] ? parseFloat(match[1]) : undefined
}

function loadForm() {
  const channel = props.channel
  if (!channel) return

  isFrequencySyncPaused.value = true
  reset()

  type.value = channel.type
  description.value = channel.description || ''
  brand.value = channel.brand || ''

  location.value = channel.location || ''
  const country = channel.country ?? DEFAULT_COUNTRY
  // The branch's province stands in for a missing one, but not abroad.
  const branchCity = country === DEFAULT_COUNTRY ? (props.branchCity ?? channel.branch?.city) : ''
  initialPlace = {
    country,
    city: channel.city ?? branchCity ?? '',
    district: channel.district ?? '',
    lat: channel.latitude != null ? Number(channel.latitude) : null,
    lng: channel.longitude != null ? Number(channel.longitude) : null,
  }
  place.value = initialPlace
  altitude.value = channel.altitude != null ? Number(channel.altitude) : undefined
  coverage.value = channel.coverage || ''

  rxFrequency.value = formatFreq(channel.rxFrequency)
  txFrequency.value = formatFreq(channel.txFrequency)
  offset.value = parseOffset(channel.offset)

  if (channel.txCtcssTone) {
    txToneType.value = 'ctcss'
    txCtcssTone.value = Number(channel.txCtcssTone)
  } else if (channel.txDcsCode) {
    txToneType.value = 'dcs'
    txDcsCode.value = channel.txDcsCode
    txDcsPolarity.value = (channel.txDcsPolarity as DcsPolarity) || 'N'
  }

  if (channel.rxCtcssTone) {
    rxToneType.value = 'ctcss'
    rxCtcssTone.value = Number(channel.rxCtcssTone)
  } else if (channel.rxDcsCode) {
    rxToneType.value = 'dcs'
    rxDcsCode.value = channel.rxDcsCode
    rxDcsPolarity.value = (channel.rxDcsPolarity as DcsPolarity) || 'N'
  }

  echolinkNode.value = channel.echolinkNode || ''
  echolinkName.value = channel.echolinkName || ''

  aprsFrequency.value = formatFreq(channel.aprsFrequency)
  aprsIsIgate.value = !!channel.aprsIsIgate
  aprsIsDigipeater.value = !!channel.aprsIsDigipeater
  aprsIgateMode.value = (channel.aprsIgateMode as IgateMode) || 'rx_only'
  aprsDigipeaterType.value = (channel.aprsDigipeaterType as DigipeaterType) || 'wide'
  aprsPath.value = channel.aprsPath || ''
  aprsServer.value = channel.aprsServer || ''

  repeaterMode.value = (channel.repeaterMode as RepeaterMode) || 'analog'
  dmrColorCode.value = channel.dmrColorCode ?? undefined
  dmrNetwork.value = (channel.dmrNetwork as DmrNetwork | undefined) ?? undefined
  dmrRepeaterId.value = channel.dmrRepeaterId ?? undefined
  talkgroups.value = (channel.talkgroups || []).map(tg => ({
    talkgroupId: tg.talkgroupId,
    talkgroupName: tg.talkgroupName || '',
    timeslot: tg.timeslot,
    isStatic: tg.isStatic,
  }))

  setTimeout(() => {
    isFrequencySyncPaused.value = false
  }, 100)
}

watch([() => props.open, () => props.channel], ([isOpen]) => {
  if (isOpen) loadForm()
}, { immediate: true })

async function handleSubmit() {
  isLoading.value = true
  try {
    const payload: Record<string, unknown> = {
      type: type.value,
      description: description.value.trim() || null,
    }

    // Echolink channels have no location fields; their district is cleared.
    if (type.value === 'echolink') payload.district = null

    if (showLocationFields.value) {
      await waitForAltitude()
      payload.location = location.value.trim() || null
      // An untouched location is not sent, so legacy values do not block other edits.
      if (!isSameLocation(place.value, initialPlace)) {
        Object.assign(payload, toLocationPayload(place.value))
      }
      payload.altitude = altitude.value ?? null
      payload.coverage = coverage.value.trim() || null
    }

    if (showRepeaterFields.value) {
      payload.repeaterMode = repeaterMode.value
      payload.brand = brand.value.trim() || null
      payload.rxFrequency = parseFreq(rxFrequency.value) ?? null
      payload.txFrequency = parseFreq(txFrequency.value) ?? null
      payload.offset = offset.value !== undefined ? offsetDisplay.value : null
      if (showAnalogFields.value) {
        if (txToneType.value === 'ctcss' && txCtcssTone.value) {
          payload.txCtcssTone = txCtcssTone.value
          payload.txDcsCode = null
          payload.txDcsPolarity = null
        } else if (txToneType.value === 'dcs' && txDcsCode.value) {
          payload.txDcsCode = txDcsCode.value
          payload.txDcsPolarity = txDcsPolarity.value
          payload.txCtcssTone = null
        } else {
          payload.txCtcssTone = null
          payload.txDcsCode = null
          payload.txDcsPolarity = null
        }
        
        if (rxToneType.value === 'ctcss' && rxCtcssTone.value) {
          payload.rxCtcssTone = rxCtcssTone.value
          payload.rxDcsCode = null
          payload.rxDcsPolarity = null
        } else if (rxToneType.value === 'dcs' && rxDcsCode.value) {
          payload.rxDcsCode = rxDcsCode.value
          payload.rxDcsPolarity = rxDcsPolarity.value
          payload.rxCtcssTone = null
        } else {
          payload.rxCtcssTone = null
          payload.rxDcsCode = null
          payload.rxDcsPolarity = null
        }
      } else {
        // Clear analog tones when in digital-only mode
        payload.txCtcssTone = null
        payload.txDcsCode = null
        payload.txDcsPolarity = null
        payload.rxCtcssTone = null
        payload.rxDcsCode = null
        payload.rxDcsPolarity = null
      }

      if (showDmrFields.value) {
        payload.dmrColorCode = dmrColorCode.value ?? null
        payload.dmrNetwork = dmrNetwork.value ?? null
        payload.dmrRepeaterId = dmrRepeaterId.value ?? null
        payload.talkgroups = talkgroupsPayload()
      } else {
        // Clear DMR fields when in analog-only mode
        payload.dmrColorCode = null
        payload.dmrNetwork = null
        payload.dmrRepeaterId = null
        payload.talkgroups = []
      }
    }

    if (showEcholinkFields.value) {
      payload.echolinkNode = echolinkNode.value.trim() || null
      payload.echolinkName = echolinkName.value.trim() || null
    }

    if (showAprsFields.value) {
      payload.aprsFrequency = parseFreq(aprsFrequency.value) ?? null
      payload.aprsIsIgate = aprsIsIgate.value
      payload.aprsIsDigipeater = aprsIsDigipeater.value
      payload.aprsIgateMode = aprsIsIgate.value ? aprsIgateMode.value : null
      payload.aprsServer = aprsIsIgate.value ? (aprsServer.value.trim() || null) : null
      payload.aprsDigipeaterType = aprsIsDigipeater.value ? aprsDigipeaterType.value : null
      payload.aprsPath = aprsIsDigipeater.value ? (aprsPath.value.trim() || null) : null
    }

    await api.patch(`/communication-channel/${props.channel.id}`, payload)

    toast.success(t('communicationChannels.updateSuccess'))
    emit('updated')
    emit('update:open', false)
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <FormSheet
    :open="props.open"
    :title="t('communicationChannels.edit')"
    :description="t('communicationChannels.editDescription')"
    size="lg"
    :submitting="isLoading"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <CommChannelFormFields
      :form="form"
      id-prefix="edit-channel"
      :frequency-input-attrs="{ type: 'text', inputmode: 'decimal' }"
    >
      <template #type>
        <FormField group :label="t('communicationChannels.type')">
          <div v-if="typeOption" class="flex items-center gap-3 rounded-lg border bg-muted/30 p-3">
            <div class="rounded-md p-2" :class="typeOption.iconActiveClass">
              <component :is="typeOption.icon" class="h-4 w-4" />
            </div>
            <span class="text-sm font-medium">{{ t(`communicationChannels.types.${type}`) }}</span>
          </div>
        </FormField>
      </template>
    </CommChannelFormFields>
  </FormSheet>
</template>
