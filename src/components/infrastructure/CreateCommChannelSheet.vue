<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FormField, FormSheet } from '@/components/shared'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { emptyLocation, isSameLocation, toLocationPayload } from '@/types/location'
import CommChannelFormFields from './CommChannelFormFields.vue'
import { CHANNEL_TYPE_OPTIONS } from './commChannelOptions'
import { useCommChannelForm } from './useCommChannelForm'

const props = defineProps<{
  open: boolean
  branchId: string
  branchCity?: string
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'created': []
}>()

const { t } = useI18n()

const form = useCommChannelForm({
  frequency: {
    empty: undefined,
    parse: (value) => (value === undefined ? undefined : Number(value)),
    format: (mhz) => mhz,
  },
  branchCity: () => props.branchCity,
  onPointChange: (next) => {
    if (next.lat != null && next.city && !location.value.trim()) {
      location.value = [next.city, next.district].filter(Boolean).join(', ')
    }
  },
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

const isLoading = ref(false)

watch(type, (newType) => {
  if (newType === 'aprs' && aprsFrequency.value == null) {
    aprsFrequency.value = 144.8
  }
})

watch(() => props.open, (isOpen) => {
  if (isOpen) reset()
})

async function handleSubmit() {
  isLoading.value = true
  try {
    const payload: Record<string, unknown> = {
      branchId: props.branchId,
      type: type.value,
      description: description.value.trim() || undefined,
    }

    if (showLocationFields.value) {
      await waitForAltitude()
      payload.location = location.value.trim() || undefined
      if (!isSameLocation(place.value, emptyLocation())) {
        Object.assign(payload, toLocationPayload(place.value))
      }
      payload.altitude = altitude.value
      payload.coverage = coverage.value.trim() || undefined
    }

    if (showRepeaterFields.value) {
      payload.repeaterMode = repeaterMode.value
      payload.brand = brand.value.trim() || undefined
      payload.rxFrequency = rxFrequency.value
      payload.txFrequency = txFrequency.value
      payload.offset = offset.value !== undefined ? offsetDisplay.value : undefined
      if (showAnalogFields.value) {
        if (txToneType.value === 'ctcss' && txCtcssTone.value) {
          payload.txCtcssTone = txCtcssTone.value
        }
        if (txToneType.value === 'dcs' && txDcsCode.value) {
          payload.txDcsCode = txDcsCode.value
          payload.txDcsPolarity = txDcsPolarity.value
        }
        if (rxToneType.value === 'ctcss' && rxCtcssTone.value) {
          payload.rxCtcssTone = rxCtcssTone.value
        }
        if (rxToneType.value === 'dcs' && rxDcsCode.value) {
          payload.rxDcsCode = rxDcsCode.value
          payload.rxDcsPolarity = rxDcsPolarity.value
        }
      }
      if (showDmrFields.value) {
        payload.dmrColorCode = dmrColorCode.value
        payload.dmrNetwork = dmrNetwork.value
        payload.dmrRepeaterId = dmrRepeaterId.value
        payload.talkgroups = talkgroupsPayload()
      }
    }

    if (showEcholinkFields.value) {
      payload.echolinkNode = echolinkNode.value.trim() || undefined
      payload.echolinkName = echolinkName.value.trim() || undefined
    }

    if (showAprsFields.value) {
      payload.aprsFrequency = aprsFrequency.value
      payload.aprsIsIgate = aprsIsIgate.value
      payload.aprsIsDigipeater = aprsIsDigipeater.value
      if (aprsIsIgate.value) {
        payload.aprsIgateMode = aprsIgateMode.value
        payload.aprsServer = aprsServer.value.trim() || undefined
      }
      if (aprsIsDigipeater.value) {
        payload.aprsDigipeaterType = aprsDigipeaterType.value
        payload.aprsPath = aprsPath.value.trim() || undefined
      }
    }

    await api.post(`/branches/${props.branchId}/communication-channel`, payload)

    toast.success(t('communicationChannels.createSuccess'))
    emit('created')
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
    :title="t('communicationChannels.create')"
    :description="t('communicationChannels.createDescription')"
    size="lg"
    :submitting="isLoading"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <CommChannelFormFields
      :form="form"
      id-prefix="create-channel"
      :frequency-input-attrs="{ type: 'number', step: '0.0001' }"
    >
      <template #type>
        <FormField v-slot="{ labelId }" group required :label="t('communicationChannels.type')" class="space-y-3">
          <div class="grid grid-cols-2 gap-2" role="radiogroup" :aria-labelledby="labelId">
            <button
              v-for="opt in CHANNEL_TYPE_OPTIONS"
              :key="opt.value"
              type="button"
              role="radio"
              :aria-checked="type === opt.value"
              class="flex items-center gap-3 rounded-lg border-2 p-3 text-left transition-all"
              :class="type === opt.value ? opt.activeClass : 'border-border hover:border-muted-foreground/50'"
              @click="type = opt.value"
            >
              <div
                class="rounded-md p-2"
                :class="type === opt.value ? opt.iconActiveClass : 'bg-muted text-muted-foreground'"
              >
                <component :is="opt.icon" class="h-4 w-4" />
              </div>
              <span class="text-sm font-medium">{{ t(`communicationChannels.types.${opt.value}`) }}</span>
            </button>
          </div>
        </FormField>
      </template>
    </CommChannelFormFields>
  </FormSheet>
</template>
