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
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import {
  DEFAULT_COUNTRY,
  emptyLocation,
  isSameLocation,
  toLocationPayload,
  type LocationValue,
} from '@/types/location'

interface Operator {
  id: string
  callSign: string
  prefix?: string
  suffix?: string
  fullName?: string
  country?: string
  city?: string
  district?: string
  gridSquare?: string
  dmrId?: number | null
  user?: {
    id: string
    fullName?: string
    email?: string
  }
}

const props = defineProps<{
  open: boolean
  operator: Operator
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'updated': []
}>()

const { t } = useI18n()

const fullName = ref('')
const location = ref<LocationValue>(emptyLocation())
let initialLocation: LocationValue = emptyLocation()
const dmrId = ref<number | undefined>()
const isLoading = ref(false)

watch(() => props.open, (isOpen) => {
  if (isOpen) {
    fullName.value = props.operator.fullName || props.operator.user?.fullName || ''
    // Coordinates are never returned for another operator: only the grid square is known.
    initialLocation = {
      country: props.operator.country?.trim() || DEFAULT_COUNTRY,
      city: props.operator.city?.trim() || '',
      district: props.operator.district?.trim() || '',
      lat: null,
      lng: null,
      gridSquare: props.operator.gridSquare?.trim().toUpperCase() || null,
    }
    location.value = { ...initialLocation }
    dmrId.value = props.operator.dmrId ?? undefined
  }
})

async function handleSubmit() {
  isLoading.value = true
  try {
    await api.patch(`/operator/${props.operator.id}`, {
      fullName: fullName.value?.trim() || null,
      ...(isSameLocation(location.value, initialLocation) ? {} : toLocationPayload(location.value)),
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
        <SheetTitle>{{ t('operators.editOperator') }}</SheetTitle>
        <SheetDescription>{{ operator.callSign }}</SheetDescription>
      </SheetHeader>

      <form @submit.prevent="handleSubmit" class="space-y-6 pb-6">
        <div class="space-y-2">
          <Label for="fullName">{{ t('form.fullName') }}</Label>
          <Input
            id="fullName"
            v-model="fullName"
            type="text"
            :placeholder="t('form.fullNamePlaceholder')"
          />
        </div>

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
            v-model="location"
            id-prefix="adminOperatorLocation"
            :standalone="false"
          />
        </div>

        <div class="trac-sheet-actions">
          <Button type="button" variant="outline" class="trac-sheet-btn" @click="emit('update:open', false)">
            <X class="h-4 w-4 mr-2" />
            {{ t('common.cancel') }}
          </Button>
          <Button type="submit" class="trac-sheet-btn" :disabled="isLoading">
            <Check class="h-4 w-4 mr-2" />
            {{ isLoading ? t('common.loading') : t('common.save') }}
          </Button>
        </div>
      </form>
    </SheetContent>
  </Sheet>
</template>
