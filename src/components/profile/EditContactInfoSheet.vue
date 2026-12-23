<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Plus, Trash2 } from 'lucide-vue-next'
import { FormField, FormSheet, IconButton, LocationField } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useFormValidation } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import {
  DEFAULT_COUNTRY,
  emptyLocation,
  isSameLocation,
  toLocationPayload,
  type LocationValue,
} from '@/types/location'

interface Address {
  type: string
  address: string
  qth?: string | null
  country?: string | null
  city?: string | null
  district?: string | null
  latitude?: number | null
  longitude?: number | null
}

interface AddressForm {
  key: number
  type: string
  address: string
  /** The stored entry; null for one added in this sheet. */
  source: Address | null
  location: LocationValue
  initialLocation: LocationValue
}

interface UserProfile {
  phoneNumbers?: string[] | null
  addresses?: Address[] | null
}

const props = defineProps<{
  open: boolean
  initialProfile?: UserProfile | null
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'updated': []
}>()

const { t } = useI18n()
const phoneNumbers = ref<string[]>([])
const addresses = ref<AddressForm[]>([])
const isLoading = ref(false)
let nextKey = 0
let storedCount = 0

// One rule per required field of each address; the keys follow the rows.
const rules: Record<string, ((value: unknown) => true | string)[]> = {}
const { errorOf, touchField, submitForm, resetValidation } = useFormValidation(rules)

function addRules(entry: () => AddressForm | undefined, key: number) {
  rules[`type-${key}`] = [() => !!entry()?.type || t('form.validation.required')]
  rules[`address-${key}`] = [() => !!entry()?.address.trim() || t('form.validation.required')]
}

function removeRules(key: number) {
  delete rules[`type-${key}`]
  delete rules[`address-${key}`]
}

function toLocation(addr: Address): LocationValue {
  return {
    country: addr.country || DEFAULT_COUNTRY,
    city: addr.city ?? '',
    district: addr.district ?? '',
    lat: addr.latitude ?? null,
    lng: addr.longitude ?? null,
    gridSquare: addr.qth || null,
  }
}

watch(() => props.open, (isOpen) => {
  if (isOpen && props.initialProfile) {
    phoneNumbers.value = props.initialProfile.phoneNumbers ? [...props.initialProfile.phoneNumbers] : []
    const stored = props.initialProfile.addresses ?? []
    storedCount = stored.length
    addresses.value = stored.map((source) => ({
      key: nextKey++,
      type: source.type,
      address: source.address,
      source,
      location: toLocation(source),
      initialLocation: toLocation(source),
    }))
    Object.keys(rules).forEach((name) => delete rules[name])
    addresses.value.forEach(({ key }) => addRules(() => addresses.value.find((a) => a.key === key), key))
    resetValidation()
  }
})

function addPhone() {
  phoneNumbers.value.push('')
}

function removePhone(index: number) {
  phoneNumbers.value.splice(index, 1)
}

function addAddress() {
  const key = nextKey++
  addRules(() => addresses.value.find((a) => a.key === key), key)
  addresses.value.push({
    key,
    type: '',
    address: '',
    source: null,
    location: emptyLocation(),
    initialLocation: emptyLocation(),
  })
}

function removeAddress(index: number) {
  removeRules(addresses.value[index]!.key)
  addresses.value.splice(index, 1)
}

function isLocationChanged(entry: AddressForm): boolean {
  return !isSameLocation(entry.location, entry.initialLocation)
}

// The API replaces the whole array, so an untouched location is resent exactly as stored.
function toAddress(entry: AddressForm): Address {
  const base = { ...entry.source, type: entry.type, address: entry.address }
  if (!isLocationChanged(entry)) {
    return {
      ...base,
      qth: base.qth || undefined,
      country: base.country || undefined,
      city: base.city || undefined,
      district: base.district || undefined,
      latitude: base.latitude ?? undefined,
      longitude: base.longitude ?? undefined,
    }
  }
  const next = toLocationPayload(entry.location)
  return {
    ...base,
    // The server derives qth from the coordinates.
    qth: entry.location.gridSquare || undefined,
    country: next.country ?? undefined,
    city: next.city ?? undefined,
    district: next.district ?? undefined,
    latitude: next.latitude ?? undefined,
    longitude: next.longitude ?? undefined,
  }
}

async function handleSubmit() {
  if (!submitForm()) return
  isLoading.value = true
  try {
    // Unchanged addresses are not sent, so legacy values do not block editing other fields.
    const addressesChanged =
      addresses.value.length !== storedCount ||
      addresses.value.some(
        (entry) =>
          !entry.source ||
          entry.type !== entry.source.type ||
          entry.address !== entry.source.address ||
          isLocationChanged(entry)
      )
    const payload = {
      phoneNumbers: phoneNumbers.value.filter(p => !!p),
      addresses: addressesChanged
        ? addresses.value
            .map(toAddress)
            .filter(a => !!a.address || !!a.qth || !!a.city || !!a.district || a.latitude != null)
        : undefined,
    }

    await api.patch('/user', payload)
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
    :title="t('account.contactInfo')"
    :description="t('profile.editContactDesc')"
    size="xl"
    novalidate
    body-class="space-y-10"
    :submitting="isLoading"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <!-- Phone Numbers -->
    <FormField :label="t('account.phoneNumbers')" group label-class="text-base font-semibold" class="space-y-4">
      <div class="space-y-3">
        <div v-for="(_, index) in phoneNumbers" :key="index" class="flex gap-2">
          <Input
            v-model="phoneNumbers[index]"
            type="tel"
            placeholder="+90 (5xx) xxx xx xx"
            :aria-label="t('account.phone')"
            @input="phoneNumbers[index] = ($event.target as HTMLInputElement).value.replace(/[^\d+()\s-]/g, '')"
          />
          <IconButton
            :label="t('common.delete')"
            variant="destructive"
            @click="removePhone(index)"
          >
            <Trash2 class="size-4" />
          </IconButton>
        </div>

        <Button type="button" variant="outline" class="w-full border-dashed py-6 hover:text-primary hover:border-primary/50 transition-all" @click="addPhone">
          <Plus class="size-4" />
          {{ t('account.addPhone') }}
        </Button>
      </div>
    </FormField>

    <!-- Addresses -->
    <FormField :label="t('account.addresses')" group label-class="text-base font-semibold" class="space-y-4">
      <div class="space-y-4">
        <div v-for="(addr, index) in addresses" :key="addr.key" class="space-y-4 p-4 border rounded-lg relative bg-muted/20">
          <IconButton
            :label="t('common.delete')"
            variant="destructive"
            class="absolute top-2 right-2"
            @click="removeAddress(index)"
          >
            <Trash2 class="size-4" />
          </IconButton>

          <FormField v-slot="{ field }" :label="t('account.addressType')" required class="pr-8"
            :error="addr.type ? undefined : errorOf(`type-${addr.key}`)"
            @blur="touchField(`type-${addr.key}`)">
            <Select v-model="addr.type">
              <SelectTrigger v-bind="field">
                <SelectValue :placeholder="t('account.addressTypePlaceholder')" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="home">{{ t('account.addressHome') }}</SelectItem>
                <SelectItem value="work">{{ t('account.addressWork') }}</SelectItem>
                <SelectItem value="other">{{ t('account.addressOther') }}</SelectItem>
              </SelectContent>
            </Select>
          </FormField>

          <FormField v-slot="{ field }" :label="t('account.addressFull')" required
            :error="addr.address.trim() ? undefined : errorOf(`address-${addr.key}`)"
            @blur="touchField(`address-${addr.key}`)">
            <Textarea
              v-bind="field"
              v-model="addr.address"
              :placeholder="t('account.addressFull')"
              class="resize-none"
              :rows="3"
            />
          </FormField>

          <FormField :label="t('profile.qth')" group>
            <LocationField
              v-model="addr.location"
              :id-prefix="`addressLocation${addr.key}`"
              :standalone="false"
            />
          </FormField>
        </div>

        <Button type="button" variant="outline" class="w-full border-dashed py-8 hover:text-primary hover:border-primary/50 transition-all" @click="addAddress">
          <Plus class="size-4" />
          {{ t('account.addAddress') }}
        </Button>
      </div>
    </FormField>
  </FormSheet>
</template>
