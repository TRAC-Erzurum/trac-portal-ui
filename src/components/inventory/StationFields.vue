<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { StationForm } from '@/components/inventory/useStationForm'
import { ConfirmDialog, FormField, LocationField } from '@/components/shared'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

/** iGate/digipeater station section of the equipment sheets (#210). */
const props = defineProps<{
  form: StationForm
  /** Base call sign, without SSID. */
  callSign: string
}>()

const { t } = useI18n()

// The form object is created once per sheet, so its refs can be taken out here.
const { existing, enabled, ssid, isIgate, igateMode, isDigipeater, aprsPath, place, consent, errors } = props.form

const SSIDS = Array.from({ length: 16 }, (_, index) => String(index))

const showConsentDialog = ref(false)
const showRemoveDialog = ref(false)

function onEnabledChange(value: boolean) {
  // Unticking a saved station deletes it on save, so it is confirmed first.
  if (!value && existing.value) showRemoveDialog.value = true
  else enabled.value = value
}

function confirmRemove() {
  enabled.value = false
  showRemoveDialog.value = false
}

function onConsentChange(value: boolean) {
  if (value) showConsentDialog.value = true
  else consent.value = false
}

function acceptConsent() {
  consent.value = true
  showConsentDialog.value = false
}
</script>

<template>
  <div class="space-y-4">
    <FormField v-slot="{ field }" :label="t('station.register')" inline>
      <Checkbox v-bind="field" :model-value="enabled" @update:model-value="(v) => onEnabledChange(v === true)" />
    </FormField>

    <template v-if="enabled">
      <div class="grid grid-cols-2 gap-3 items-start">
        <FormField v-slot="{ field }" :label="t('station.callSign')">
          <Input v-bind="field" :model-value="callSign" readonly />
        </FormField>
        <FormField v-slot="{ field }" :label="t('station.ssid')" required :error="errors.ssid">
          <Select v-model="ssid">
            <SelectTrigger v-bind="field" class="w-full">
              <SelectValue :placeholder="t('station.ssidPlaceholder')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="option in SSIDS" :key="option" :value="option">{{ option }}</SelectItem>
            </SelectContent>
          </Select>
        </FormField>
      </div>

      <FormField :label="t('communicationChannels.aprsStationType')" group required :error="errors.role">
        <div class="flex flex-wrap gap-4">
          <FormField v-slot="{ field }" label="iGate" inline>
            <Checkbox v-bind="field" :model-value="isIgate" @update:model-value="(v) => (isIgate = v === true)" />
          </FormField>
          <FormField v-slot="{ field }" label="Digipeater" inline>
            <Checkbox
              v-bind="field"
              :model-value="isDigipeater"
              @update:model-value="(v) => (isDigipeater = v === true)"
            />
          </FormField>
        </div>
      </FormField>

      <FormField v-if="isIgate" v-slot="{ field }" :label="t('communicationChannels.aprsIgateMode')">
        <Select v-model="igateMode">
          <SelectTrigger v-bind="field" class="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="rx_only">{{ t('communicationChannels.aprsIgateModes.rx_only') }}</SelectItem>
            <SelectItem value="tx_rx">{{ t('communicationChannels.aprsIgateModes.tx_rx') }}</SelectItem>
          </SelectContent>
        </Select>
      </FormField>

      <FormField v-if="isDigipeater" v-slot="{ field }" :label="t('communicationChannels.aprsPath')">
        <Input v-bind="field" v-model="aprsPath" type="text" />
      </FormField>

      <FormField :label="t('communicationChannels.location')" group required :error="errors.location">
        <LocationField v-model="place" :standalone="false" id-prefix="station-location" />
      </FormField>

      <FormField v-if="!existing" v-slot="{ field }" :label="t('station.consent')" inline :error="errors.consent">
        <Checkbox v-bind="field" :model-value="consent" @update:model-value="(v) => onConsentChange(v === true)" />
      </FormField>
    </template>

    <ConfirmDialog
      v-model:open="showConsentDialog"
      :title="t('station.consentTitle')"
      :description="t('station.consentBody')"
      :confirm-label="t('station.consentAccept')"
      @confirm="acceptConsent"
    />
    <ConfirmDialog
      v-model:open="showRemoveDialog"
      :title="t('station.removeTitle')"
      :description="t('station.removeBody')"
      :confirm-label="t('station.removeConfirm')"
      destructive
      @confirm="confirmRemove"
    />
  </div>
</template>
