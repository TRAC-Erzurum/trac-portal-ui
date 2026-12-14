<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Check, X } from 'lucide-vue-next'
import ObservationPhotoInput from '@/components/disasters/ObservationPhotoInput.vue'
import SeverityRadioGroup from '@/components/disasters/SeverityRadioGroup.vue'
import { LocationField } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { Textarea } from '@/components/ui/textarea'
import { useAsyncStaleGuard, usePlaceLookup } from '@/composables'
import { translateError } from '@/i18n'
import { ROOT_OBSERVATION_TYPES } from '@/lib/observation-hierarchy'
import { api, type ApiError } from '@/lib/api'
import type { Observation, ObservationSeverity, ObservationType } from '@/types/disaster'
import { emptyLocation, isSameLocation, type LocationValue } from '@/types/location'

const props = defineProps<{
  open: boolean
  disasterId: string
  initialType?: ObservationType
  initialLat?: number
  initialLng?: number
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  created: []
  addInformation: [observation: Observation]
  feedbackSupport: [observationId: string]
}>()

const { t } = useI18n()
const { resolvePlace } = usePlaceLookup()

const type = ref<ObservationType | ''>('')
const severity = ref<ObservationSeverity | 'NONE'>('NONE')
const description = ref('')
const eventTime = ref('')
const photoFiles = ref<File[]>([])
const location = ref<LocationValue>(emptyLocation())
const locationField = ref<InstanceType<typeof LocationField>>()
const isLoading = ref(false)
const isLocating = ref(false)
const openGuard = useAsyncStaleGuard()
let openToken = 0
let userChoseLocation = false
const similarObservations = ref<Observation[]>([])
const showSimilarDialog = ref(false)

const sheetTitle = computed(() =>
  props.initialType && type.value
    ? t(`disaster.observationType.${type.value}`)
    : t('disaster.createObservation'),
)

function toLocalDatetimeValue(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function buildLocationLabel(): string | undefined {
  const parts = [location.value.district, location.value.city].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : undefined
}

// A point taken from the device or the caller: set it at once, then fill in the address.
async function fillFromPoint(lat: number, lng: number) {
  const token = openToken
  location.value = { ...emptyLocation(), lat, lng }
  const result = await resolvePlace(lat, lng)
  await nextTick()
  // The sheet was reopened, or the user has changed the location in the meantime.
  if (!openGuard.isCurrent(token)) return
  if (location.value.lat !== lat || location.value.lng !== lng) return
  if (result.status === 'unavailable') {
    locationField.value?.keepPointOnEdit(lat, lng)
    return
  }
  const { country, city, district } = result.place
  if (!country) locationField.value?.keepPointOnEdit(lat, lng)
  location.value = {
    country: country ?? '',
    city: city ?? '',
    district: district ?? '',
    lat,
    lng,
  }
}

function onLocationChange(value: LocationValue) {
  userChoseLocation = true
  isLocating.value = false
  location.value = value
}

function attemptDeviceLocation() {
  if (!navigator.geolocation) return
  const token = openToken
  isLocating.value = true
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      if (!openGuard.isCurrent(token)) return
      isLocating.value = false
      // The user already chose a location: do not overwrite it.
      if (userChoseLocation || !isSameLocation(location.value, emptyLocation())) return
      fillFromPoint(pos.coords.latitude, pos.coords.longitude)
    },
    () => {
      if (openGuard.isCurrent(token)) isLocating.value = false
    },
    { enableHighAccuracy: true, timeout: 15000 },
  )
}

watch(() => props.open, (isOpen) => {
  if (isOpen) {
    openToken = openGuard.beginReplace()
    type.value = props.initialType ?? ROOT_OBSERVATION_TYPES[0] ?? ''
    severity.value = 'NONE'
    description.value = ''
    eventTime.value = toLocalDatetimeValue()
    photoFiles.value = []
    location.value = emptyLocation()
    userChoseLocation = false
    isLocating.value = false
    similarObservations.value = []
    showSimilarDialog.value = false
    if (props.initialLat != null && props.initialLng != null) {
      fillFromPoint(props.initialLat, props.initialLng)
    } else {
      attemptDeviceLocation()
    }
  }
})

async function uploadPhotos(observationId: string) {
  if (photoFiles.value.length === 0) return
  const formData = new FormData()
  for (const file of photoFiles.value) {
    formData.append('photos', file)
  }
  try {
    await api.post(`/observation/${observationId}/photos`, formData)
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
  }
}

// A map point or at least a province is required. Without a point the observation is
// saved with the province/district label and no coordinates.
function hasLocationChoice(): boolean {
  return location.value.lat != null || !!location.value.city
}

async function createObservation(manageLoading = true) {
  if (!type.value || !hasLocationChoice()) {
    toast.error(t('form.validation.required'))
    return false
  }

  if (manageLoading) isLoading.value = true
  try {
    const created = await api.post<Observation>(
      `/disaster/${props.disasterId}/observations`,
      {
        type: type.value,
        lat: location.value.lat ?? undefined,
        lng: location.value.lng ?? undefined,
        locationLabel: buildLocationLabel(),
        country: location.value.country || undefined,
        city: location.value.city || undefined,
        // The stored observation field is still `province`; it carries the same value as `city`.
        province: location.value.city || undefined,
        district: location.value.district || undefined,
        severity: severity.value === 'NONE' ? undefined : severity.value,
        description: description.value.trim() || undefined,
        eventTime: eventTime.value ? new Date(eventTime.value).toISOString() : undefined,
      },
    )
    await uploadPhotos(created.id)
    toast.success(t('disaster.createObservationSuccess'))
    emit('created')
    emit('update:open', false)
    return true
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
    return false
  } finally {
    if (manageLoading) isLoading.value = false
  }
}

async function checkSimilarAndSubmit() {
  if (!type.value || !hasLocationChoice()) {
    toast.error(t('form.validation.required'))
    return
  }

  // Similar-observation matching is coordinate based, so it is skipped without a map selection.
  if (location.value.lat == null) {
    await createObservation()
    return
  }

  isLoading.value = true
  try {
    const similar = await api.get<Observation[]>(
      `/disaster/${props.disasterId}/observations/similar?lat=${location.value.lat}&lng=${location.value.lng}&type=${type.value}`,
    )
    if (similar.length > 0) {
      similarObservations.value = similar
      showSimilarDialog.value = true
      return
    }
    await createObservation(false)
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
  } finally {
    isLoading.value = false
  }
}

async function handleSimilarSupport(observation: Observation) {
  showSimilarDialog.value = false
  isLoading.value = true
  try {
    await api.post(`/observation/${observation.id}/feedback`, { type: 'SUPPORT' })
    toast.success(t('disaster.feedbackSuccess'))
    emit('feedbackSupport', observation.id)
    emit('update:open', false)
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
  } finally {
    isLoading.value = false
  }
}

function handleSimilarAddInformation(observation: Observation) {
  showSimilarDialog.value = false
  emit('addInformation', observation)
  emit('update:open', false)
}

async function handleCreateAnyway() {
  showSimilarDialog.value = false
  await createObservation()
}
</script>

<template>
  <Sheet :open="open" @update:open="emit('update:open', $event)">
    <SheetContent class="sm:max-w-md overflow-y-auto px-4 sm:px-6">
      <SheetHeader>
        <SheetTitle>{{ sheetTitle }}</SheetTitle>
        <SheetDescription>{{ t('disaster.createObservationDescription') }}</SheetDescription>
      </SheetHeader>

      <form class="space-y-4 py-4 px-1" @submit.prevent="checkSimilarAndSubmit">
        <div v-if="!initialType" class="space-y-2">
          <Label for="obs-type">{{ t('disaster.typeLabel') }}</Label>
          <Select v-model="type">
            <SelectTrigger id="obs-type" class="w-full">
              <SelectValue :placeholder="t('disaster.selectType')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="opt in ROOT_OBSERVATION_TYPES" :key="opt" :value="opt">
                {{ t(`disaster.observationType.${opt}`) }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div class="space-y-2">
          <Label>{{ t('disaster.location') }}</Label>
          <p v-if="isLocating" role="status" class="text-xs text-muted-foreground">
            {{ t('common.loading') }}
          </p>
          <LocationField
            ref="locationField"
            :model-value="location"
            id-prefix="obs-location"
            :standalone="false"
            @update:model-value="onLocationChange"
          />
        </div>

        <div class="space-y-2">
          <Label id="obs-severity-label">{{ t('disaster.severity') }}</Label>
          <SeverityRadioGroup v-model="severity" label-id="obs-severity-label" />
        </div>

        <div class="space-y-2">
          <Label for="obs-event-time">{{ t('disaster.eventTime') }}</Label>
          <input
            id="obs-event-time"
            v-model="eventTime"
            type="datetime-local"
            class="border-input flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        </div>

        <div class="space-y-2">
          <Label for="obs-description">{{ t('disaster.description') }}</Label>
          <Textarea
            id="obs-description"
            v-model="description"
            :placeholder="t('disaster.descriptionPlaceholder')"
            rows="3"
          />
        </div>

        <ObservationPhotoInput v-model="photoFiles" />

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

  <Dialog v-model:open="showSimilarDialog">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{{ t('disaster.similarFound') }}</DialogTitle>
        <DialogDescription>{{ t('disaster.similarFoundDescription') }}</DialogDescription>
      </DialogHeader>
      <ul class="space-y-2 max-h-48 overflow-y-auto">
        <li
          v-for="obs in similarObservations"
          :key="obs.id"
          class="p-3 rounded-lg border border-border/50 text-sm"
        >
          <p class="font-medium">{{ t(`disaster.observationType.${obs.type}`) }}</p>
          <p class="text-muted-foreground text-xs mt-1">
            {{ obs.locationLabel || (obs.lat != null && obs.lng != null ? `${obs.lat.toFixed(4)}, ${obs.lng.toFixed(4)}` : '-') }}
          </p>
        </li>
      </ul>
      <DialogFooter class="flex-col sm:flex-col gap-2">
        <Button
          variant="outline"
          class="w-full"
          @click="handleSimilarSupport(similarObservations[0]!)"
        >
          {{ t('disaster.observedToo') }}
        </Button>
        <Button
          variant="outline"
          class="w-full"
          @click="handleSimilarAddInformation(similarObservations[0]!)"
        >
          {{ t('disaster.addInformation') }}
        </Button>
        <Button variant="outline" class="w-full" :disabled="isLoading" @click="handleCreateAnyway">
          {{ t('disaster.createNewAnyway') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
