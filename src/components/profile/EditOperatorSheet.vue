<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FormField, FormSheet, LocationField } from '@/components/shared'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useAsyncStaleGuard } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import {
  DEFAULT_COUNTRY,
  isSameLocation,
  toLocationPayload,
  type LocationValue,
} from '@/types/location'

export interface ProfileOperator {
  country?: string | null
  district?: string | null
  city?: string | null
  gridSquare?: string | null
  latitude?: number | null
  longitude?: number | null
  dmrId?: number | null
}

interface Profile {
  operator?: ProfileOperator
}

const props = withDefaults(
  defineProps<{
    open: boolean
    initialProfile?: Profile | null
  }>(),
  { initialProfile: null }
)

const emit = defineEmits<{
  'update:open': [value: boolean]
  'updated': []
}>()

const { t } = useI18n()

const location = ref<LocationValue | null>(null)
let initialLocation: LocationValue | null = null
const dmrId = ref<number | undefined>()
const isLoading = ref(false)
const isInitializing = ref(false)
const openGuard = useAsyncStaleGuard()

function toLocation(op?: ProfileOperator): LocationValue {
  return {
    country: op?.country?.trim() || DEFAULT_COUNTRY,
    city: op?.city?.trim() || '',
    district: op?.district?.trim() || '',
    lat: op?.latitude ?? null,
    lng: op?.longitude ?? null,
    gridSquare: op?.gridSquare?.trim().toUpperCase() || null,
  }
}

// The profile response has no coordinates; only the own-operator endpoint returns them.
async function fetchOperator(): Promise<ProfileOperator | undefined> {
  try {
    return await api.get<ProfileOperator>('/user/operator')
  } catch {
    if (props.initialProfile) return props.initialProfile.operator
    return (await api.get<Profile>('/user/profile')).operator
  }
}

watch(() => props.open, async (isOpen) => {
  const token = openGuard.beginReplace()
  if (!isOpen) return
  location.value = null
  initialLocation = null
  dmrId.value = undefined
  isInitializing.value = true
  try {
    const op = await fetchOperator()
    if (!openGuard.isCurrent(token)) return
    initialLocation = toLocation(op)
    location.value = { ...initialLocation }
    dmrId.value = op?.dmrId ?? undefined
  } catch {
    // ignore
  } finally {
    if (openGuard.isCurrent(token)) isInitializing.value = false
  }
}, { immediate: true })

async function handleSubmit() {
  isLoading.value = true
  try {
    const locationChanged =
      !!location.value && !!initialLocation && !isSameLocation(location.value, initialLocation)
    await api.patch('/user/operator', {
      ...(locationChanged ? toLocationPayload(location.value!) : {}),
      dmrId: dmrId.value ?? null,
    })

    toast.success(t('profile.profileUpdated'))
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
    :open="open"
    size="sm"
    :title="t('profile.editOperator')"
    :description="t('profile.editOperatorDesc')"
    body-class="space-y-6"
    :submitting="isLoading"
    :submit-disabled="isInitializing"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <FormField id="dmrId" v-slot="{ field }" :label="t('profile.dmrId')" :hint="t('profile.dmrIdHint')">
      <Input v-bind="field" v-model.number="dmrId" type="number" placeholder="2860001" />
    </FormField>

    <FormField :label="t('profile.qth')" group>
      <LocationField
        v-if="location"
        v-model="location"
        id-prefix="editOperatorLocation"
        :standalone="false"
      />
      <div v-else-if="isInitializing" role="status">
        <span class="sr-only">{{ t('common.loading') }}</span>
        <Skeleton class="h-9 w-full" />
      </div>
    </FormField>
  </FormSheet>
</template>
