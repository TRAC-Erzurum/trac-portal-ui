<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Phone, MapPin, HeartPulse, Briefcase, Calendar, Badge, UserCircle } from 'lucide-vue-next'
import { EmptyState, SectionHeader, StatusBadge } from '@/components/shared'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useDateFormat } from '@/composables'
import { api } from '@/lib/api'

interface Address {
  type: string
  address: string
  qth?: string | null
  city?: string | null
  district?: string | null
}

interface EmergencyContact {
  name: string
  callSign?: string
  phone: string
}

interface UserProfile {
  id: string
  fullName?: string
  profession?: string | null
  birthDate?: string | null
  idNumber?: string | null
  phoneNumbers?: string[] | null
  addresses?: Address[] | null
  emergencyContacts?: EmergencyContact[] | null
}

const props = defineProps<{
  open: boolean
  userId: string
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const { t } = useI18n()
const { formatDateLong } = useDateFormat()

const profile = ref<UserProfile | null>(null)
const isLoading = ref(false)
const loadFailed = ref(false)

async function fetchDetails() {
  if (!props.userId) return
  isLoading.value = true
  loadFailed.value = false
  try {
    profile.value = await api.get<UserProfile>(`/user/${props.userId}`)
  } catch (err) {
    console.error('Failed to fetch user details:', err)
    profile.value = null
    loadFailed.value = true
  } finally {
    isLoading.value = false
  }
}

watch(() => props.open, (isOpen) => {
  if (isOpen) {
    fetchDetails()
  }
})
</script>

<template>
  <Sheet :open="open" @update:open="emit('update:open', $event)">
    <SheetContent class="sm:max-w-xl overflow-y-auto px-4 sm:px-6">
      <SheetHeader>
        <SheetTitle>{{ t('account.detailedInfo') }}</SheetTitle>
        <SheetDescription>{{ profile?.fullName }}</SheetDescription>
      </SheetHeader>

      <div v-if="isLoading" class="mt-8 space-y-4">
        <Skeleton class="h-5 w-40" />
        <Skeleton v-for="i in 3" :key="i" class="h-16 rounded-lg" />
      </div>

      <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchDetails" />

      <div v-else-if="profile" class="mt-8 space-y-8 pb-10">
        <!-- Contact Info Section -->
        <div class="space-y-4">
          <SectionHeader size="sm" :icon="Phone" :title="t('account.contactInfo')" class="mb-0" />
          <div class="space-y-4">
            <div v-if="profile.phoneNumbers?.length" class="space-y-2">
              <p class="text-xs font-bold uppercase text-muted-foreground">{{ t('account.phoneNumbers') }}</p>
              <div v-for="phone in profile.phoneNumbers" :key="phone" class="text-sm border p-2 rounded-lg bg-muted/20">{{ phone }}</div>
            </div>
            <div v-if="profile.addresses?.length" class="space-y-2">
              <p class="text-xs font-bold uppercase text-muted-foreground">{{ t('account.addresses') }}</p>
              <div v-for="(addr, idx) in profile.addresses" :key="idx" class="border p-3 rounded-lg bg-muted/20 space-y-2">
                <div class="flex items-center justify-between">
                  <StatusBadge tone="primary" class="uppercase">
                    <template v-if="addr.type === 'home'">{{ t('account.addressHome') }}</template>
                    <template v-else-if="addr.type === 'work'">{{ t('account.addressWork') }}</template>
                    <template v-else>{{ t('account.addressOther') }}</template>
                  </StatusBadge>
                  <StatusBadge v-if="addr.qth">
                    <template #icon><MapPin aria-hidden="true" /></template>
                    {{ addr.qth }}
                  </StatusBadge>
                </div>
                <div v-if="addr.district || addr.city" class="text-xs text-muted-foreground">{{ [addr.district, addr.city].filter(Boolean).join(', ') }}</div>
                <div class="text-sm whitespace-pre-wrap">{{ addr.address }}</div>
              </div>
            </div>
            <EmptyState
              v-if="!profile.phoneNumbers?.length && !profile.addresses?.length"
              compact
              :message="t('common.noData')"
            />
          </div>
        </div>

        <Separator />

        <!-- Personal Info Section -->
        <div class="space-y-4">
          <SectionHeader size="sm" :icon="UserCircle" :title="t('account.personalInfo')" class="mb-0" />
          <div class="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div class="space-y-1">
              <p class="text-xs font-bold uppercase text-muted-foreground">{{ t('account.profession') }}</p>
              <p class="text-sm font-medium flex items-center gap-2">
                <Briefcase class="size-4 text-muted-foreground" />
                {{ profile.profession || '-' }}
              </p>
            </div>
            <div class="space-y-1">
              <p class="text-xs font-bold uppercase text-muted-foreground">{{ t('account.birthDate') }}</p>
              <p class="text-sm font-medium flex items-center gap-2">
                <Calendar class="size-4 text-muted-foreground" />
                {{ profile.birthDate ? formatDateLong(profile.birthDate) : '-' }}
              </p>
            </div>
            <div class="space-y-1 sm:col-span-2">
              <p class="text-xs font-bold uppercase text-muted-foreground">{{ t('account.idNumber') }}</p>
              <p class="text-sm font-medium flex items-center gap-2">
                <Badge class="size-4 text-muted-foreground" />
                {{ profile.idNumber || '-' }}
              </p>
            </div>
          </div>
        </div>

        <Separator />

        <!-- Emergency Contact Section -->
        <div class="space-y-4">
          <SectionHeader size="sm" :icon="HeartPulse" :title="t('account.emergencyContacts')" class="mb-0" />
          <div v-if="profile.emergencyContacts?.length" class="space-y-3">
            <div v-for="(contact, idx) in profile.emergencyContacts" :key="idx" class="rounded-lg border p-3 flex flex-col gap-1 bg-muted/20">
              <div class="flex items-center justify-between font-medium">
                <span class="truncate">{{ contact.name }}</span>
                <StatusBadge v-if="contact.callSign" tone="primary">{{ contact.callSign }}</StatusBadge>
              </div>
              <div class="text-sm text-muted-foreground">{{ contact.phone }}</div>
            </div>
          </div>
          <EmptyState v-else compact :message="t('common.noData')" />
        </div>
      </div>
    </SheetContent>
  </Sheet>
</template>
