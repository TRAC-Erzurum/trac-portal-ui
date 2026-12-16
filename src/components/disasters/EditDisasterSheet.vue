<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Check, X } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { LocationField } from '@/components/shared'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import type { Disaster, DisasterMetadata, DisasterType } from '@/types/disaster'
import {
  DEFAULT_COUNTRY,
  emptyLocation,
  isSameLocation,
  toLocationPayload,
  type LocationValue,
} from '@/types/location'

const props = defineProps<{
  open: boolean
  disaster: Disaster | null
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  updated: [disaster: Disaster]
}>()

const { t } = useI18n()

const name = ref('')
const type = ref<DisasterType>('EARTHQUAKE_DRILL')
const magnitude = ref('')
const epicenterLocation = ref<LocationValue>(emptyLocation())
let initialEpicenter: LocationValue = emptyLocation()
const affectedCitiesInput = ref('')
const isLoading = ref(false)

function loadFromDisaster(disaster: Disaster) {
  name.value = disaster.name
  type.value = disaster.type
  magnitude.value =
    disaster.metadata?.magnitude != null
      ? Number(disaster.metadata.magnitude).toFixed(1)
      : ''
  const metadata = disaster.metadata
  const lat = metadata?.epicenterLat
  const lng = metadata?.epicenterLng
  const hasPoint = lat != null && lng != null
  initialEpicenter = {
    country: metadata?.epicenterCountry || DEFAULT_COUNTRY,
    city: metadata?.epicenterCity ?? '',
    district: metadata?.epicenterDistrict ?? '',
    lat: hasPoint ? lat : null,
    lng: hasPoint ? lng : null,
  }
  epicenterLocation.value = { ...initialEpicenter }
  affectedCitiesInput.value = disaster.metadata?.affectedCities?.join(', ') ?? ''
}

function formatMagnitude() {
  const raw = magnitude.value.trim().replace(',', '.')
  if (!raw) {
    magnitude.value = ''
    return
  }
  const num = Number(raw)
  magnitude.value = Number.isNaN(num) ? '' : num.toFixed(1)
}

function epicenterLabel(location: LocationValue): string {
  return [location.district, location.city].filter(Boolean).join(', ')
}

function epicenterMetadata(location: LocationValue): DisasterMetadata {
  const fields = toLocationPayload(location)
  const label = epicenterLabel(location)
  return {
    epicenterLat: fields.latitude ?? undefined,
    epicenterLng: fields.longitude ?? undefined,
    epicenterCountry: fields.country ?? undefined,
    epicenterCity: fields.city ?? undefined,
    epicenterDistrict: fields.district ?? undefined,
    epicenter: label || undefined,
  }
}

watch(
  () => [props.open, props.disaster] as const,
  ([isOpen, disaster]) => {
    if (isOpen && disaster) loadFromDisaster(disaster)
  },
)

function parseAffectedCities(): string[] | undefined {
  const cities = affectedCitiesInput.value
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)
  return cities.length > 0 ? cities : undefined
}

async function handleSubmit() {
  if (!props.disaster || !name.value.trim()) {
    toast.error(t('form.validation.required'))
    return
  }

  isLoading.value = true
  try {
    // The API replaces metadata as a whole: keep what is stored and change only what was edited.
    const metadata: DisasterMetadata = { ...props.disaster.metadata }
    delete metadata.magnitude
    delete metadata.affectedCities
    const magnitudeValue = Number(magnitude.value.trim().replace(',', '.'))
    if (magnitude.value.trim() !== '' && !Number.isNaN(magnitudeValue)) {
      metadata.magnitude = magnitudeValue
    }
    if (!isSameLocation(epicenterLocation.value, initialEpicenter)) {
      Object.assign(metadata, epicenterMetadata(epicenterLocation.value))
    }
    const cities = parseAffectedCities()
    if (cities) metadata.affectedCities = cities

    const disaster = await api.patch<Disaster>(`/disaster/${props.disaster.id}`, {
      name: name.value.trim(),
      type: type.value,
      metadata,
    })

    toast.success(t('disaster.updateSuccess'))
    emit('updated', disaster)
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
  <Sheet :open="open" @update:open="emit('update:open', $event)">
    <SheetContent class="sm:max-w-md overflow-y-auto px-4 sm:px-6">
      <SheetHeader>
        <SheetTitle>{{ t('disaster.edit') }}</SheetTitle>
        <SheetDescription>{{ t('disaster.editDescription') }}</SheetDescription>
      </SheetHeader>

      <form class="space-y-4 py-4 px-1" @submit.prevent="handleSubmit">
        <div class="space-y-2">
          <Label for="edit-disaster-name">{{ t('disaster.name') }}</Label>
          <Input id="edit-disaster-name" v-model="name" type="text" class="w-full" />
        </div>

        <div class="space-y-2">
          <Label for="edit-disaster-type">{{ t('disaster.type') }}</Label>
          <Select v-model="type">
            <SelectTrigger id="edit-disaster-type" class="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="EARTHQUAKE_DRILL">
                {{ t('disaster.disasterType.EARTHQUAKE_DRILL') }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div class="space-y-2">
          <Label for="edit-disaster-magnitude">{{ t('disaster.magnitude') }}</Label>
          <Input
            id="edit-disaster-magnitude"
            v-model="magnitude"
            type="text"
            inputmode="decimal"
            class="w-full"
            @blur="formatMagnitude"
          />
        </div>

        <div class="space-y-2">
          <Label>{{ t('disaster.epicenter') }}</Label>
          <LocationField v-model="epicenterLocation" id-prefix="disaster-epicenter-edit" :standalone="false" />
        </div>

        <div class="space-y-2">
          <Label for="edit-disaster-cities">{{ t('disaster.affectedCities') }}</Label>
          <Input id="edit-disaster-cities" v-model="affectedCitiesInput" type="text" class="w-full" />
        </div>

        <div class="trac-sheet-actions">
          <Button type="button" variant="outline" class="trac-sheet-btn" @click="emit('update:open', false)">
            <X class="h-4 w-4 mr-2" />
            {{ t('common.cancel') }}
          </Button>
          <Button type="submit" variant="outline" class="trac-sheet-btn" :disabled="isLoading">
            <Check class="h-4 w-4 mr-2" />
            {{ isLoading ? t('common.loading') : t('common.save') }}
          </Button>
        </div>
      </form>
    </SheetContent>
  </Sheet>
</template>
