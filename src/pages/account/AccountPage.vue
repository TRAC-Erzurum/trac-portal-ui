<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import { Calendar, Camera, Edit, History, Key, LogIn, Mail, Plus, RefreshCw, Radio, Trash2, UserCircle, Phone, MapPin, Briefcase, GraduationCap } from 'lucide-vue-next'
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
import { Skeleton } from '@/components/ui/skeleton'
import { UserAvatar } from '@/components/ui/user-avatar'
import ContestAwardList from '@/components/contests/ContestAwardList.vue'
import { useFormat, type PageTab } from '@/composables'
import { useAuthStore } from '@/stores/auth'
import { translateError } from '@/i18n'
import { AlertBanner, IconButton, LocatorMapPreview, SectionHeader, StatusBadge, EmptyState, PageTabs } from '@/components/shared'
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
const { date } = useFormat()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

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
const pendingEditEmergency = ref(false)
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

const tabs = computed<PageTab[]>(() => [
  { value: 'personal', label: t('tabs.personal') },
  { value: 'call-sign', label: t('tabs.callSign') },
  { value: 'emergency', label: t('tabs.emergency') },
  { value: 'expertise', label: t('tabs.expertise') },
])

// Without an operator the "set operator" call to action has to be the first thing seen.
// Decided on the first profile load, so setting the operator does not move the view.
const defaultTab = ref<string | null>(null)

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

const memberSince = computed(() => date(profile.value?.createdAt))

async function fetchProfile() {
  isLoading.value = true
  try {
    profile.value = await api.get<Profile>('/user/profile')
    defaultTab.value ??= hasOperator.value ? 'personal' : 'call-sign'
    fetchCallSigns()
  } catch {
    profile.value = null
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
    } else if (edit === 'emergency') {
      pendingEditEmergency.value = true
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

watch(
  () => [profile.value, pendingEditEmergency.value] as const,
  ([p, pending]) => {
    if (pending && p) {
      pendingEditEmergency.value = false
      showEditEmergency.value = true
    }
  },
  { immediate: true }
)
</script>

<template>
  <AppLayout :title="t('nav.account')">
    <template #actions>
      <template v-if="profile">
        <Button v-if="profileUrl && !authStore.isGuest" as-child variant="outline">
          <RouterLink :to="profileUrl">
            <UserCircle class="size-4" />
            {{ t('account.viewProfile') }}
          </RouterLink>
        </Button>
        <Button variant="outline" @click="showChangePassword = true">
          <Key class="size-4" />
          {{ t('profile.changePassword') }}
        </Button>
      </template>
    </template>

    <div class="space-y-6">
      <template v-if="isLoading">
        <div class="space-y-8">
          <div class="flex flex-col gap-4 sm:flex-row sm:gap-6">
            <Skeleton class="size-24 rounded-full self-center sm:self-start shrink-0" />
            <div class="flex-1 space-y-3 w-full min-w-0">
              <Skeleton class="h-7 w-full max-w-xs mx-auto sm:mx-0" />
              <Skeleton class="h-5 w-full max-w-sm mx-auto sm:mx-0" />
              <Skeleton class="h-4 w-full max-w-xs mx-auto sm:mx-0" />
            </div>
          </div>
          <Skeleton class="h-px" />
          <div class="space-y-3">
            <Skeleton class="h-5 w-40" />
            <Skeleton class="h-4 w-full max-w-md" />
          </div>
        </div>
      </template>

      <EmptyState v-else-if="!profile" variant="error" @retry="fetchProfile" />

      <template v-else-if="profile">

        <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
          <div class="flex flex-col items-center sm:items-start shrink-0 gap-1">
            <div class="relative group">
              <UserAvatar :picture="profile.picture" class="size-24" />
              <div
                class="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                :class="{ 'opacity-100': isUploadingAvatar }">
                <div v-if="isUploadingAvatar"
                  class="size-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <template v-else>
                  <IconButton :label="t('profile.changeAvatar')" @click="triggerFileInput" class="trac-avatar-overlay-btn">
                    <Camera class="size-4 text-white" />
                  </IconButton>
                  <IconButton
                    v-if="profile.picture"
                    :label="t('profile.deleteAvatar')"
                    @click="deleteAvatar"
                    class="trac-avatar-overlay-btn-danger"
                  >
                    <Trash2 class="size-4 text-white" />
                  </IconButton>
                </template>
              </div>
              <input ref="fileInputRef" type="file" accept="image/jpeg,image/png,image/webp" class="hidden"
                @change="handleAvatarChange" />
            </div>
            <p class="text-xs text-muted-foreground text-center sm:text-left">{{ t('common.maxUploadSize') }}</p>
          </div>
          <div class="min-w-0 flex-1 w-full space-y-3">
            <div class="min-w-0">
              <SectionHeader as="h2" :title="displayName" class="mb-0 break-words" />
              <p v-if="hasOperator && profile.fullName" class="text-sm text-muted-foreground break-words">{{ profile.fullName }}</p>
            </div>
            <div class="flex flex-col gap-y-2 text-sm text-muted-foreground">
              <span v-if="memberSince" class="flex items-center gap-1.5">
                <Calendar class="size-4 shrink-0" />
                {{ memberSince }}
              </span>
              <span class="flex items-start gap-1.5 min-w-0">
                <Mail class="size-4 shrink-0 mt-0.5" />
                <span class="break-all min-w-0">{{ profile.email }}</span>
              </span>
              <span v-if="profile.provider" class="flex items-center gap-1.5">
                <LogIn class="size-4 shrink-0" />
                <span class="capitalize">{{ profile.provider }}</span>
              </span>
            </div>
          </div>
        </div>

        <AlertBanner v-if="callSignStatus" tone="neutral" role="note" :icon="null">
          <p class="font-medium flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{{ callSignStatus.text }}</span>
            <Button
              v-if="callSignStatus.cancellable"
              variant="link"
              :loading="isCancellingRequest"
              @click="cancelPendingCallSignRequest"
            >
              {{ t('account.cancelRequest') }}
            </Button>
          </p>
          <p v-if="callSignStatus.reason" class="mt-1 text-muted-foreground">
            {{ t('account.rejectionReason', { reason: callSignStatus.reason }) }}
          </p>
        </AlertBanner>

        <PageTabs :tabs="tabs" :default-value="defaultTab ?? 'personal'" :ready="defaultTab !== null">
          <template #personal>
            <div class="space-y-6">
              <AlertBanner
                tone="neutral"
                size="sm"
                role="note"
                :icon="null"
                class="text-muted-foreground"
                :message="t('account.sensitiveDataNotice')"
              />
              <div class="grid grid-cols-1 gap-6 md:grid-cols-2">
                <!-- Contact Info Section -->
                <div class="space-y-4 rounded-lg border p-5">
                  <SectionHeader :icon="Phone" :title="t('account.contactInfo')" class="mb-0">
                    <template #actions>
                      <Button variant="outline" size="sm" class="shrink-0"
                        @click="showEditContact = true"
                        :aria-label="t('account.contactInfo')">
                        <Edit class="size-4" />
                        {{ t('common.edit') }}
                      </Button>
                    </template>
                  </SectionHeader>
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
                          <StatusBadge v-if="addr.qth" size="sm">
                            <template #icon><MapPin aria-hidden="true" /></template>
                            {{ addr.qth }}
                          </StatusBadge>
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
                <div class="space-y-4 rounded-lg border p-5">
                  <SectionHeader :icon="UserCircle" :title="t('account.personalInfo')" class="mb-0">
                    <template #actions>
                      <Button variant="outline" size="sm" class="shrink-0"
                        @click="showEditPersonalBasics = true"
                        :aria-label="t('account.personalInfo')">
                        <Edit class="size-4" />
                        {{ t('common.edit') }}
                      </Button>
                    </template>
                  </SectionHeader>
                  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div class="space-y-1">
                      <p class="text-xs text-muted-foreground">{{ t('account.profession') }}</p>
                      <p class="text-sm font-medium flex items-center gap-2">
                        <Briefcase class="size-4 text-muted-foreground" />
                        {{ profile.profession || '-' }}
                      </p>
                    </div>
                    <div class="space-y-1">
                      <p class="text-xs text-muted-foreground">{{ t('account.birthDate') }}</p>
                      <p class="text-sm font-medium flex items-center gap-2">
                        <Calendar class="size-4 text-muted-foreground" />
                        {{ date(profile.birthDate) }}
                      </p>
                    </div>
                    <div class="space-y-1 sm:col-span-2">
                      <p class="text-xs text-muted-foreground">{{ t('account.idNumber') }}</p>
                      <p class="text-sm font-medium flex items-center gap-2">
                        <UserCircle class="size-4 text-muted-foreground" />
                        {{ profile.idNumber || '-' }}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </template>
          <template #call-sign>
            <div v-if="!hasOperator" class="w-full min-w-0">
              <div class="rounded-lg border border-dashed p-4 sm:p-6 space-y-4">
                <div class="flex items-start gap-4">
                  <div class="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Radio class="size-6" />
                  </div>
                  <div class="min-w-0 flex-1 space-y-2">
                    <SectionHeader :title="t('account.setOperatorTitle')" class="mb-0" />
                    <p class="text-sm text-muted-foreground">{{ t('account.setOperatorDesc') }}</p>
                  </div>
                </div>
                <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <Button
                    variant="outline"
                    size="sm"
                    @click="showSetOperator = true"
                    :aria-label="t('account.setOperatorAction')"
                  >
                    <Radio class="size-4" />
                    {{ t('account.setOperatorAction') }}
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
                    @click="openOperatorSheet"
                    :aria-label="t('profile.editOperatorAction')"
                  >
                    <Edit class="size-4" />
                    {{ t('common.edit') }}
                  </Button>
                  <Button
                    v-if="canChangeCallSign"
                    variant="outline"
                    size="sm"
                    @click="showRenewCallSign = true"
                    :aria-label="t('account.renewCallSign')"
                  >
                    <RefreshCw class="size-4" />
                    {{ t('account.renewCallSign') }}
                  </Button>
                </div>
              </div>
              <p class="text-xs text-muted-foreground">{{ t('profile.qth') }}</p>
              <LocatorMapPreview :grid-square="gridSquareForMap" @click="onLocatorMapClick" />

              <section v-if="callSignOverview" class="space-y-3">
                <SectionHeader :icon="History" :title="t('account.formerCallSigns')" class="mb-0">
                  <template #actions>
                    <Button
                      v-if="canChangeCallSign"
                      variant="outline"
                      size="sm"
                      class="shrink-0"
                      @click="showAddFormerCallSign = true"
                      :aria-label="t('account.addFormerCallSign')"
                    >
                      <Plus class="size-4" />
                      {{ t('account.addFormerCallSign') }}
                    </Button>
                  </template>
                </SectionHeader>
                <ul v-if="endedCallSigns.length" class="space-y-1 text-sm">
                  <li v-for="(period, idx) in endedCallSigns" :key="idx">{{ formatCallSignPeriod(period, date) }}</li>
                </ul>
                <EmptyState v-else compact :message="t('account.noFormerCallSigns')" />
              </section>
            </div>
          </template>
          <template #emergency>
            <div class="space-y-4">
              <AlertBanner
                tone="neutral"
                size="sm"
                role="note"
                :icon="null"
                class="text-muted-foreground"
                :message="t('account.sensitiveDataNotice')"
              />
              <div class="flex justify-end">
                <Button variant="outline" size="sm" class="shrink-0"
                  @click="showEditEmergency = true"
                  :aria-label="t('account.emergencyContacts')">
                  <Edit class="size-4" />
                  {{ t('common.edit') }}
                </Button>
              </div>
              <div class="space-y-4 rounded-lg border p-5">
                <div v-if="profile.emergencyContacts?.length" class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div v-for="(contact, idx) in profile.emergencyContacts" :key="idx"
                    class="rounded-lg bg-muted/30 p-3 flex flex-col gap-1">
                    <div class="flex items-center justify-between font-medium">
                      <span class="truncate">{{ contact.name }}</span>
                      <span v-if="contact.callSign" class="font-mono font-medium">{{ contact.callSign }}</span>
                    </div>
                    <div class="text-sm text-muted-foreground">{{ contact.phone }}</div>
                  </div>
                </div>
                <div v-else class="text-sm text-muted-foreground italic">
                  {{ t('common.noData') }}
                </div>
              </div>
            </div>
          </template>
          <template #expertise>
            <div class="space-y-4">
              <div class="flex justify-end">
                <Button variant="outline" size="sm" class="shrink-0"
                  @click="showEditExpertise = true"
                  :aria-label="t('account.editExpertise')">
                  <Edit class="size-4" />
                  {{ t('common.edit') }}
                </Button>
              </div>
              <div class="space-y-6 rounded-lg border p-5">
                <div class="grid gap-8 lg:grid-cols-2">
                  <!-- Expertise Areas -->
                  <div class="space-y-3">
                    <p class="text-sm font-medium text-muted-foreground uppercase tracking-wider">{{ t('account.expertiseAreas') }}</p>
                    <div v-if="profile.expertiseAreas?.length" class="flex flex-wrap gap-2">
                      <StatusBadge v-for="area in profile.expertiseAreas" :key="area" class="text-foreground">
                        {{ area }}
                      </StatusBadge>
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
                        <div class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          <GraduationCap class="size-5" />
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
          </template>
        </PageTabs>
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
      <SectionHeader heading-id="account-awards-heading" :title="t('contests.awardsHeading')" />
      <ContestAwardList :operator-id="profile.operator.id" />
    </section>
  </AppLayout>
</template>
