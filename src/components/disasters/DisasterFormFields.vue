<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { FormField, LocationField } from '@/components/shared'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { DisasterType } from '@/types/disaster'
import type { LocationValue } from '@/types/location'

/** Form body shared by `CreateDisasterSheet` and `EditDisasterSheet`; state comes from `useDisasterForm`. */
defineProps<{
  /** Prefix of the field ids; keeps them unique while both sheets exist on a page. */
  idPrefix: string
  locationIdPrefix: string
  namePlaceholder?: string
  citiesPlaceholder?: string
  /** Error shown under the name field. */
  nameError?: string
}>()

const emit = defineEmits<{
  /** The name field lost focus. */
  nameBlur: []
}>()

const name = defineModel<string>('name', { required: true })
const type = defineModel<DisasterType>('type', { required: true })
const magnitude = defineModel<string>('magnitude', { required: true })
const epicenterLocation = defineModel<LocationValue>('epicenterLocation', { required: true })
const affectedCities = defineModel<string>('affectedCities', { required: true })

const { t } = useI18n()

function formatMagnitude() {
  const raw = magnitude.value.trim().replace(',', '.')
  if (!raw) {
    magnitude.value = ''
    return
  }
  const num = Number(raw)
  magnitude.value = Number.isNaN(num) ? '' : num.toFixed(1)
}
</script>

<template>
  <FormField
    :id="`${idPrefix}-name`"
    v-slot="{ field }"
    :label="t('disaster.name')"
    required
    :error="nameError"
    @blur="emit('nameBlur')"
  >
    <Input v-bind="field" v-model="name" type="text" :placeholder="namePlaceholder" />
  </FormField>

  <FormField :id="`${idPrefix}-type`" v-slot="{ field }" :label="t('disaster.type')" required>
    <Select v-model="type">
      <SelectTrigger v-bind="field" class="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="EARTHQUAKE_DRILL">
          {{ t('disaster.disasterType.EARTHQUAKE_DRILL') }}
        </SelectItem>
      </SelectContent>
    </Select>
  </FormField>

  <FormField :id="`${idPrefix}-magnitude`" v-slot="{ field }" :label="t('disaster.magnitude')">
    <Input v-bind="field" v-model="magnitude" type="text" inputmode="decimal" @blur="formatMagnitude" />
  </FormField>

  <FormField :label="t('disaster.epicenter')" group>
    <LocationField v-model="epicenterLocation" :id-prefix="locationIdPrefix" :standalone="false" />
  </FormField>

  <FormField :id="`${idPrefix}-cities`" v-slot="{ field }" :label="t('disaster.affectedCities')">
    <Input v-bind="field" v-model="affectedCities" type="text" :placeholder="citiesPlaceholder" />
  </FormField>
</template>
