<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import { Calendar, Camera, ChevronRight, Edit, History, Key, LogIn, Mail, Plus, RefreshCw, Radio, Trash2, UserCircle, Phone, MapPin, HeartPulse, Briefcase, GraduationCap } from 'lucide-vue-next'
import AppLayout from '@/components/layout/AppLayout.vue'
import AddFormerCallSignSheet from '@/components/profile/AddFormerCallSignSheet.vue'
import RenewCallSignSheet from '@/components/profile/RenewCallSignSheet.vue'
import ChangePasswordSheet from '@/components/profile/ChangePasswordSheet.vue'
import EditOperatorSheet from '@/components/profile/EditOperatorSheet.vue'
import SetOperatorSheet from '@/components/profile/SetOperatorSheet.vue'
import EditContactInfoSheet from '@/components/profile/EditContactInfoSheet.vue'
import EditPersonalBasicsSheet from '@/components/profile/EditPersonalBasicsSheet.vue'
import EditEmergencyContactsSheet from '@/components/profile/EditEmergencyContactsSheet.vue'
import EditExpertiseSheet from '@/components/profile/EditExpertiseSheet.vue'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { UserAvatar } from '@/components/ui/user-avatar'
import ContestAwardList from '@/components/contests/ContestAwardList.vue'
import { useDateFormat } from '@/composables'
import { useAuthStore } from '@/stores/auth'
import { translateError } from '@/i18n'
import { LocatorMapPreview } from '@/components/shared'
import { MAX_UPLOAD_BYTES } from '@/constants/upload'
import { api, type ApiError } from '@/lib/api'
import { formatCallSign } from '@/lib/formatters'
import {
  type CallSignsOverview,
  formatCallSignPeriod,
  sortRequestsNewestFirst,
} from '@/types/call-sign'

interface Operator {
  id?: string
  callSign: string
  prefix?: string
  suffix?: string
  country?: string
  city?: string
  district?: string
  gridSquare?: string
  dmrId?: number | null
  callSignVerified?: boolean
}

interface CallSignStatusLine {
  text: string
  reason: string | null
  cancellable: boolean
}

const REJECTION_VISIBLE_MS = 30 * 24 * 60 * 60 * 1000

interface Profile {
  id: string
  email: string
  fullName?: string
  role: string
  picture?: string
  provider?: string
  createdAt: string
  operator?: Operator
  profession?: string | null
  birthDate?: string | null
  idNumber?: string | null
  phoneNumbers?: string[] | null
  addresses?: { type: string; address: string; qth?: string | null; city?: string | null; district?: string | null }[] | null
  emergencyContacts?: { name: string; callSign?: string; phone: string }[] | null
  expertiseAreas?: string[] | null
  trainings?: { title: string; institution?: string; year?: number }[] | null
}

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { formatDateLong } = useDateFormat()

const profileUrl = computed(() => {
  const id = authStore.user?.operator?.id ?? profile.value?.operator?.id
  return id ? { name: 'profile', params: { id } } : null
})

const profile = ref<Profile | null>(null)
const isLoading = ref(true)
const fileInputRef = ref<HTMLInputElement>()
const isUploadingAvatar = ref(false)
const showEditContact = ref(false)
const showEditPersonalBasics = ref(false)
const showEditEmergency = ref(false)
const showEditExpertise = ref(false)
const showEditOperator = ref(false)
const showSetOperator = ref(false)
const showChangePassword = ref(false)
const pendingEditOperator = ref(false)
const showRenewCallSign = ref(false)
const showAddFormerCallSign = ref(false)
const callSignOverview = ref<CallSignsOverview | null>(null)
const isCancellingRequest = ref(false)

const sortedCallSignRequests = computed(() => sortRequestsNewestFirst(callSignOverview.value?.requests ?? []))

const pendingCallSignRequest = computed(() =>
  sortedCallSignRequests.value.find((r) => r.status === 'pending') ?? null
)

const endedCallSigns = computed(() =>
  (callSignOverview.value?.periods ?? []).filter((p) => p.validTo !== null)
)

const currentCallSignValidFrom = computed(() =>
  (callSignOverview.value?.periods ?? []).find((p) => p.validTo === null)?.validFrom ?? null
)

const canChangeCallSign = computed(() =>
  hasOperator.value &&
  callSignOverview.value !== null &&
  profile.value?.operator?.callSignVerified === true &&
  !pendingCallSignRequest.value
)

const callSignStatus = computed<CallSignStatusLine | null>(() => {
  const newest = sortedCallSignRequests.value[0]
  if (!newest) return null
  if (newest.status === 'pending') {
    if (newest.type === 'registration') {
      return { text: t('account.statusRegistrationPending'), reason: null, cancellable: false }
    }
    return {
      text: t('account.statusRequestPending', { callSign: newest.callSign }),
      reason: null,
      cancellable: true,
    }
  }
  if (
    newest.status === 'rejected' &&
    newest.processedAt &&
    Date.now() - Date.parse(newest.processedAt) <= REJECTION_VISIBLE_MS
  ) {
    return {
      text: t('account.statusRequestRejected', { callSign: newest.callSign }),
      reason: newest.rejectionReason,
      cancellable: false,
    }
  }
  return null
})

async function fetchCallSigns() {
  try {
    callSignOverview.value = await api.get<CallSignsOverview>('/user/me/call-signs')
  } catch {
    callSignOverview.value = null
  }
}

async function cancelPendingCallSignRequest() {
  const pending = pendingCallSignRequest.value
  if (!pending) return

  isCancellingRequest.value = true
  try {
    await api.delete(`/user/me/call-sign-requests/${pending.id}`)
    toast.success(t('account.requestCancelled'))
    await fetchCallSigns()
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
  } finally {
    isCancellingRequest.value = false
  }
}

const formattedCallSign = computed(() => {
  const op = profile.value?.operator
  if (!op) return '-'
  return formatCallSign(op)
})

const hasOperator = computed(() => !!profile.value?.operator)

const displayName = computed(() => {
  if (hasOperator.value) return formattedCallSign.value
  return profile.value?.fullName || profile.value?.email || '-'
})

const gridSquareForMap = computed(() =>
  profile.value?.operator?.gridSquare?.trim() ?? null
)

function onLocatorMapClick() {
  if (gridSquareForMap.value) {
    router.push({ path: '/map', query: { locator: gridSquareForMap.value } })
  } else if (hasOperator.value) {
    showEditOperator.value = true
  } else {
    showSetOperator.value = true
  }
}

function openOperatorSheet() {
  if (hasOperator.value) {
    showEditOperator.value = true
  } else {
    showSetOperator.value = true
  }
}

const memberSince = computed(() => formatDateLong(profile.value?.createdAt))

async function fetchProfile() {
  isLoading.value = true
  try {
    profile.value = await api.get<Profile>('/user/profile')
    fetchCallSigns()
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
  } finally {
    isLoading.value = false
  }
}

function triggerFileInput() {
  fileInputRef.value?.click()
}

async function handleAvatarChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    toast.error(t('profile.invalidFileType'))
    return
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    toast.error(t('error.fileTooLarge'))
    return
  }

  isUploadingAvatar.value = true
  try {
    const formData = new FormData()
    formData.append('file', file)

    const response = await fetch(`${import.meta.env.VITE_API_URL}/user/upload`, {
      method: 'POST',
      body: formData,
      credentials: 'include',
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'error.serverError' }))
      throw { message: error.message } as ApiError
    }

    await fetchProfile()
    await authStore.checkAuth()
    toast.success(t('profile.avatarUpdated'))
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
  } finally {
    isUploadingAvatar.value = false
    input.value = ''
  }
}

async function deleteAvatar() {
  if (!profile.value?.picture) return

  isUploadingAvatar.value = true
  try {
    await api.delete('/user/picture')
    await fetchProfile()
    await authStore.checkAuth()
    toast.success(t('profile.avatarDeleted'))
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
  } finally {
    isUploadingAvatar.value = false
  }
}

async function handleProfileUpdated() {
  await fetchProfile()
  await authStore.checkAuth()
}

onMounted(() => {
  fetchProfile()
})

watch(
  () => route.query.edit,
  (edit) => {
    if (edit === 'operator') {
      pendingEditOperator.value = true
      router.replace({ path: '/account', query: {} })
    }
  },
  { immediate: true }
)

watch(
  () => [profile.value, pendingEditOperator.value] as const,
  ([p, pending]) => {
    if (pending && p) {
      pendingEditOperator.value = false
      if (p.operator) {
        showEditOperator.value = true
      } else {
        showSetOperator.value = true
      }
    }
  },
  { immediate: true }
)
</script>

<template>
  <AppLayout :title="t('nav.account')">
    <div class="space-y-6">
      <template v-if="isLoading">
        <div class="animate-pulse space-y-8">
          <div class="flex flex-col gap-4 sm:flex-row sm:gap-6">
            <div class="h-24 w-24 rounded-full bg-muted self-center sm:self-start shrink-0" />
            <div class="flex-1 space-y-3 w-full min-w-0">
              <div class="h-7 w-full max-w-xs bg-muted rounded mx-auto sm:mx-0" />
              <div class="h-5 w-full max-w-sm bg-muted rounded mx-auto sm:mx-0" />
              <div class="h-4 w-full max-w-xs bg-muted rounded mx-auto sm:mx-0" />
            </div>
          </div>
          <div class="h-px bg-muted" />
          <div class="space-y-3">
            <div class="h-5 w-40 bg-muted rounded" />
            <div class="h-4 w-full max-w-md bg-muted rounded" />
          </div>
        </div>
      </template>

      <template v-else-if="profile">

        <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
          <div class="flex flex-col items-center sm:items-start shrink-0 gap-1">
            <div class="relative group">
              <UserAvatar :picture="profile.picture" class="h-24 w-24" />
              <div
                class="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                :class="{ 'opacity-100': isUploadingAvatar }">
                <div v-if="isUploadingAvatar"
                  class="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <template v-else>
                  <Button variant="ghost" size="icon-sm" @click="triggerFileInput" class="trac-avatar-overlay-btn"
                    :title="t('profile.changeAvatar')" :aria-label="t('profile.changeAvatar')">
                    <Camera class="h-4 w-4 text-white" />
                  </Button>
                  <Button v-if="profile.picture" variant="ghost" size="icon-sm" @click="deleteAvatar"
                    class="trac-avatar-overlay-btn-danger" :title="t('profile.deleteAvatar')" :aria-label="t('profile.deleteAvatar')">
                    <Trash2 class="h-4 w-4 text-white" />
                  </Button>
                </template>
              </div>
              <input ref="fileInputRef" type="file" accept="image/jpeg,image/png,image/webp" class="hidden"
                @change="handleAvatarChange" />
            </div>
            <p class="text-xs text-muted-foreground text-center sm:text-left">{{ t('common.maxUploadSize') }}</p>
          </div>
          <div class="min-w-0 flex-1 w-full space-y-3">
            <div class="min-w-0">
              <h2 class="text-2xl font-bold break-words">{{ displayName }}</h2>
              <p v-if="hasOperator && profile.fullName" class="text-lg text-muted-foreground break-words">{{ profile.fullName }}</p>
            </div>
            <div class="flex flex-col gap-y-2 text-sm text-muted-foreground">
              <span v-if="memberSince" class="flex items-center gap-1.5">
                <Calendar class="h-4 w-4 shrink-0" />
                {{ memberSince }}
              </span>
              <span class="flex items-start gap-1.5 min-w-0">
                <Mail class="h-4 w-4 shrink-0 mt-0.5" />
                <span class="break-all min-w-0">{{ profile.email }}</span>
              </span>
              <span v-if="profile.provider" class="flex items-center gap-1.5">
                <LogIn class="h-4 w-4 shrink-0" />
                <span class="capitalize">{{ profile.provider }}</span>
              </span>
            </div>
          </div>
        </div>

        <Separator class="my-8" />

        <div
          v-if="callSignStatus"
          class="rounded-lg border bg-muted/30 px-4 py-3 text-sm space-y-1"
        >
          <p class="font-medium flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{{ callSignStatus.text }}</span>
            <button
              v-if="callSignStatus.cancellable"
              type="button"
              class="text-primary underline underline-offset-2 hover:opacity-80 disabled:opacity-50"
              :disabled="isCancellingRequest"
              @click="cancelPendingCallSignRequest"
            >
              {{ t('account.cancelRequest') }}
            </button>
          </p>
          <p v-if="callSignStatus.reason" class="text-muted-foreground">
            {{ t('account.rejectionReason', { reason: callSignStatus.reason }) }}
          </p>
        </div>

        <div v-if="!hasOperator" class="w-full min-w-0">
          <div class="rounded-xl border border-dashed border-border p-4 sm:p-6 space-y-4">
            <div class="flex items-start gap-4">
              <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Radio class="h-6 w-6" />
              </div>
              <div class="min-w-0 flex-1 space-y-2">
                <h3 class="text-base font-semibold">{{ t('account.setOperatorTitle') }}</h3>
                <p class="text-sm text-muted-foreground">{{ t('account.setOperatorDesc') }}</p>
              </div>
            </div>
            <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button
                variant="outline"
                size="sm"
                class="w-full sm:w-auto"
                @click="showSetOperator = true"
                :title="t('account.setOperatorAction')"
                :aria-label="t('account.setOperatorAction')"
              >
                <Radio class="h-4 w-4 mr-2" />
                {{ t('account.setOperatorAction') }}
              </Button>
              <Button
                variant="outline"
                size="sm"
                class="w-full sm:w-auto"
                @click="showChangePassword = true"
                :title="t('profile.changePassword')"
                :aria-label="t('profile.changePassword')"
              >
                <Key class="h-4 w-4 mr-2" />
                {{ t('profile.changePassword') }}
              </Button>
            </div>
          </div>
        </div>

        <div v-else class="w-full min-w-0 space-y-3">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
            <div class="min-w-0 flex-1">
              <p class="text-xs text-muted-foreground">{{ t('profile.dmrId') }}</p>
              <p class="text-sm font-medium font-mono">{{ profile.operator?.dmrId || '-' }}</p>
            </div>
            <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap w-full sm:w-auto shrink-0">
              <Button
                variant="outline"
                size="sm"
                class="w-full sm:w-auto"
                @click="openOperatorSheet"
                :title="t('profile.editOperatorAction')"
                :aria-label="t('profile.editOperatorAction')"
              >
                <Edit class="h-4 w-4 mr-2" />
                {{ t('common.edit') }}
              </Button>
              <Button
                v-if="canChangeCallSign"
                variant="outline"
                size="sm"
                class="w-full sm:w-auto"
                @click="showRenewCallSign = true"
                :title="t('account.renewCallSign')"
                :aria-label="t('account.renewCallSign')"
              >
                <RefreshCw class="h-4 w-4 mr-2" />
                {{ t('account.renewCallSign') }}
              </Button>
              <Button
                variant="outline"
                size="sm"
                class="w-full sm:w-auto"
                @click="showChangePassword = true"
                :title="t('profile.changePassword')"
                :aria-label="t('profile.changePassword')"
              >
                <Key class="h-4 w-4 mr-2" />
                {{ t('profile.changePassword') }}
              </Button>
            </div>
          </div>
          <p class="text-xs text-muted-foreground">{{ t('profile.qth') }}</p>
          <LocatorMapPreview :grid-square="gridSquareForMap" @click="onLocatorMapClick" />

          <section v-if="callSignOverview" class="space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h3 class="flex items-center gap-2 font-semibold min-w-0 flex-1">
                <History class="h-4 w-4 text-primary shrink-0" />
                <span class="truncate">{{ t('account.formerCallSigns') }}</span>
              </h3>
              <Button
                v-if="canChangeCallSign"
                variant="outline"
                size="sm"
                class="shrink-0 w-full sm:w-auto"
                @click="showAddFormerCallSign = true"
                :title="t('account.addFormerCallSign')"
                :aria-label="t('account.addFormerCallSign')"
              >
                <Plus class="h-4 w-4 mr-2" />
                {{ t('account.addFormerCallSign') }}
              </Button>
            </div>
            <ul v-if="endedCallSigns.length" class="space-y-1 text-sm">
              <li v-for="(period, idx) in endedCallSigns" :key="idx">{{ formatCallSignPeriod(period) }}</li>
            </ul>
            <p v-else class="text-sm text-muted-foreground">{{ t('account.noFormerCallSigns') }}</p>
          </section>
        </div>

        <Separator class="my-8" />

        <div class="bg-muted/50 p-3 rounded-md border border-muted text-xs text-muted-foreground">
          {{ t('account.sensitiveDataNotice') }}
        </div>
        <div class="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <!-- Contact Info Section -->
          <div class="space-y-4 rounded-xl border p-5">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h3 class="flex items-center gap-2 font-semibold min-w-0 flex-1">
                <Phone class="h-4 w-4 text-primary shrink-0" />
                <span class="truncate">{{ t('account.contactInfo') }}</span>
              </h3>
              <Button variant="outline" size="sm" class="shrink-0 w-full sm:w-auto"
                @click="showEditContact = true" :title="t('account.contactInfo')"
                :aria-label="t('account.contactInfo')">
                <Edit class="h-4 w-4" />
                {{ t('common.edit') }}
              </Button>
            </div>
            <div class="space-y-3">
              <div v-if="profile.phoneNumbers?.length" class="space-y-1">
                <p class="text-xs text-muted-foreground">{{ t('account.phoneNumbers') }}</p>
                <div v-for="phone in profile.phoneNumbers" :key="phone" class="text-sm">{{ phone }}</div>
              </div>
              <div v-if="profile.addresses?.length" class="space-y-1">
                <p class="text-xs text-muted-foreground">{{ t('account.addresses') }}</p>
                <div v-for="(addr, idx) in profile.addresses" :key="idx" class="border-l-2 pl-3 py-1 space-y-1">
                  <div class="flex items-center gap-2 text-xs font-medium uppercase text-muted-foreground">
                    <span v-if="addr.type === 'home'">{{ t('account.addressHome') }}</span>
                    <span v-else-if="addr.type === 'work'">{{ t('account.addressWork') }}</span>
                    <span v-else>{{ t('account.addressOther') }}</span>
                    <span v-if="addr.qth" class="flex items-center gap-1 text-[10px] bg-muted px-1.5 py-0.5 rounded">
                      <MapPin class="h-3 w-3" />
                      {{ addr.qth }}
                    </span>
                  </div>
                  <div v-if="addr.district || addr.city" class="text-xs text-muted-foreground">{{ [addr.district, addr.city].filter(Boolean).join(', ') }}</div>
                  <div class="text-sm whitespace-pre-wrap">{{ addr.address }}</div>
                </div>
              </div>
              <div v-if="!profile.phoneNumbers?.length && !profile.addresses?.length"
                class="text-sm text-muted-foreground italic">
                {{ t('common.noData') }}
              </div>
            </div>
          </div>

          <!-- Personal Info Section -->
          <div class="space-y-4 rounded-xl border p-5">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h3 class="flex items-center gap-2 font-semibold min-w-0 flex-1">
                <UserCircle class="h-4 w-4 text-primary shrink-0" />
                <span class="truncate">{{ t('account.personalInfo') }}</span>
              </h3>
              <Button variant="outline" size="sm" class="shrink-0 w-full sm:w-auto"
                @click="showEditPersonalBasics = true" :title="t('account.personalInfo')"
                :aria-label="t('account.personalInfo')">
                <Edit class="h-4 w-4" />
                {{ t('common.edit') }}
              </Button>
            </div>
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div class="space-y-1">
                <p class="text-xs text-muted-foreground">{{ t('account.profession') }}</p>
                <p class="text-sm font-medium flex items-center gap-2">
                  <Briefcase class="h-4 w-4 text-muted-foreground" />
                  {{ profile.profession || '-' }}
                </p>
              </div>
              <div class="space-y-1">
                <p class="text-xs text-muted-foreground">{{ t('account.birthDate') }}</p>
                <p class="text-sm font-medium flex items-center gap-2">
                  <Calendar class="h-4 w-4 text-muted-foreground" />
                  {{ profile.birthDate ? formatDateLong(profile.birthDate) : '-' }}
                </p>
              </div>
              <div class="space-y-1 sm:col-span-2">
                <p class="text-xs text-muted-foreground">{{ t('account.idNumber') }}</p>
                <p class="text-sm font-medium flex items-center gap-2">
                  <UserCircle class="h-4 w-4 text-muted-foreground" />
                  {{ profile.idNumber || '-' }}
                </p>
              </div>
            </div>
          </div>

          <!-- Emergency Contact Section -->
          <div class="space-y-4 rounded-xl border p-5 md:col-span-2">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h3 class="flex items-center gap-2 font-semibold min-w-0 flex-1">
                <HeartPulse class="h-4 w-4 text-destructive shrink-0" />
                <span class="truncate">{{ t('account.emergencyContacts') }}</span>
              </h3>
              <Button variant="outline" size="sm" class="shrink-0 w-full sm:w-auto"
                @click="showEditEmergency = true" :title="t('account.emergencyContacts')"
                :aria-label="t('account.emergencyContacts')">
                <Edit class="h-4 w-4" />
                {{ t('common.edit') }}
              </Button>
            </div>
            <div v-if="profile.emergencyContacts?.length" class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div v-for="(contact, idx) in profile.emergencyContacts" :key="idx"
                class="rounded-lg bg-muted/30 p-3 flex flex-col gap-1">
                <div class="flex items-center justify-between font-medium">
                  <span class="truncate">{{ contact.name }}</span>
                  <span v-if="contact.callSign" class="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded">{{
                    contact.callSign }}</span>
                </div>
                <div class="text-sm text-muted-foreground">{{ contact.phone }}</div>
              </div>
            </div>
            <div v-else class="text-sm text-muted-foreground italic">
              {{ t('common.noData') }}
            </div>
          </div>

          <!-- Expertise & Training Section -->
          <div class="space-y-6 rounded-xl border p-5 md:col-span-2">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h3 class="flex items-center gap-2 font-semibold min-w-0 flex-1">
                <GraduationCap class="h-4 w-4 text-primary shrink-0" />
                <span class="truncate">{{ t('account.expertise') }}</span>
              </h3>
              <Button variant="outline" size="sm" class="shrink-0 w-full sm:w-auto"
                @click="showEditExpertise = true" :title="t('account.editExpertise')"
                :aria-label="t('account.editExpertise')">
                <Edit class="h-4 w-4" />
                {{ t('common.edit') }}
              </Button>
            </div>

            <div class="grid gap-8 lg:grid-cols-2">
              <!-- Expertise Areas -->
              <div class="space-y-3">
                <p class="text-sm font-medium text-muted-foreground uppercase tracking-wider">{{ t('account.expertiseAreas') }}</p>
                <div v-if="profile.expertiseAreas?.length" class="flex flex-wrap gap-2">
                  <div v-for="area in profile.expertiseAreas" :key="area" class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80 bg-primary/5 text-primary-foreground font-normal border-primary/20">
                    {{ area }}
                  </div>
                </div>
                <div v-else class="text-sm text-muted-foreground italic">
                  {{ t('account.expertiseEmpty') }}
                </div>
              </div>

              <!-- Trainings -->
              <div class="space-y-3">
                <p class="text-sm font-medium text-muted-foreground uppercase tracking-wider">{{ t('account.trainings') }}</p>
                <div v-if="profile.trainings?.length" class="space-y-3">
                  <div v-for="(training, idx) in profile.trainings" :key="idx" class="flex gap-3">
                    <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <GraduationCap class="h-5 w-5" />
                    </div>
                    <div>
                      <h4 class="text-sm font-semibold leading-none">{{ training.title }}</h4>
                      <p v-if="training.institution" class="mt-1 text-xs text-muted-foreground">{{ training.institution }}</p>
                      <p v-if="training.year" class="mt-1 text-xs font-medium text-primary">{{ training.year }}</p>
                    </div>
                  </div>
                </div>
                <div v-else class="text-sm text-muted-foreground italic">
                  {{ t('account.expertiseEmpty') }}
                </div>
              </div>
            </div>
          </div>
        </div>

        <section v-if="profileUrl && !authStore.isGuest" class="mt-8 space-y-4">
          <Separator class="mb-8" />
          <RouterLink :to="profileUrl"
            class="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-5 p-4 sm:p-6 rounded-xl border border-border bg-muted/20 hover:bg-muted/40 hover:border-primary/30 transition-all duration-200 group min-w-0">
            <div
              class="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary group-hover:bg-primary/15 transition-colors">
              <UserCircle class="h-8 w-8" />
            </div>
            <div class="min-w-0 flex-1">
              <h3 class="text-base font-semibold text-foreground group-hover:text-primary transition-colors">
                {{ t('account.viewProfile') }}
              </h3>
              <p class="text-sm text-muted-foreground mt-0.5">
                {{ t('account.viewProfileDesc') }}
              </p>
            </div>
            <ChevronRight
              class="h-5 w-5 shrink-0 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
          </RouterLink>
        </section>
      </template>
    </div>

    <EditPersonalBasicsSheet v-model:open="showEditPersonalBasics" :initial-profile="profile"
      @updated="handleProfileUpdated" />
    <EditContactInfoSheet v-model:open="showEditContact" :initial-profile="profile" @updated="handleProfileUpdated" />
    <EditEmergencyContactsSheet v-model:open="showEditEmergency" :initial-profile="profile"
      @updated="handleProfileUpdated" />
    <EditExpertiseSheet v-model:open="showEditExpertise" :initial-profile="profile" @updated="handleProfileUpdated" />
    <SetOperatorSheet v-model:open="showSetOperator" @updated="handleProfileUpdated" />
    <RenewCallSignSheet v-model:open="showRenewCallSign" @updated="handleProfileUpdated" />
    <AddFormerCallSignSheet
      v-model:open="showAddFormerCallSign"
      :current-valid-from="currentCallSignValidFrom"
      @updated="handleProfileUpdated"
    />
    <EditOperatorSheet v-if="hasOperator" v-model:open="showEditOperator" :initial-profile="profile" @updated="handleProfileUpdated" />
    <ChangePasswordSheet v-model:open="showChangePassword" />

    <section v-if="profile?.operator?.id" aria-labelledby="account-awards-heading">
      <Separator class="my-8" />
      <h3 id="account-awards-heading" class="text-sm font-medium text-muted-foreground mb-4">{{ t('contests.awardsHeading') }}</h3>
      <ContestAwardList :operator-id="profile.operator.id" />
    </section>
  </AppLayout>
</template>
