<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Check, X } from 'lucide-vue-next'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LocationField } from '@/components/shared'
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
  <Sheet :open="open" @update:open="emit('update:open', $event)">
    <SheetContent class="sm:max-w-md overflow-y-auto px-4 sm:px-6">
      <SheetHeader>
        <SheetTitle>{{ t('profile.editOperator') }}</SheetTitle>
        <SheetDescription>{{ t('profile.editOperatorDesc') }}</SheetDescription>
      </SheetHeader>

      <form @submit.prevent="handleSubmit" class="space-y-6 pb-6">
        <div class="space-y-2">
          <Label for="dmrId">{{ t('profile.dmrId') }}</Label>
          <Input
            id="dmrId"
            v-model.number="dmrId"
            type="number"
            placeholder="2860001"
          />
          <p class="text-xs text-muted-foreground">{{ t('profile.dmrIdHint') }}</p>
        </div>

        <div class="space-y-2">
          <Label>{{ t('profile.qth') }}</Label>
          <LocationField
            v-if="location"
            v-model="location"
            id-prefix="editOperatorLocation"
            :standalone="false"
          />
          <p v-else-if="isInitializing" role="status" class="text-xs text-muted-foreground">
            {{ t('common.loading') }}
          </p>
        </div>

        <div class="trac-sheet-actions">
          <Button type="button" variant="outline" class="trac-sheet-btn" @click="emit('update:open', false)">
            <X class="h-4 w-4 mr-2" />
            {{ t('common.cancel') }}
          </Button>
          <Button type="submit" class="trac-sheet-btn" :disabled="isLoading || isInitializing">
            <Check class="h-4 w-4 mr-2" />
            {{ isLoading ? t('common.loading') : t('common.save') }}
          </Button>
        </div>
      </form>
    </SheetContent>
  </Sheet>
</template>
