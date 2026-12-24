<script setup lang="ts">
import { computed, inject, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { CheckCircle2 } from 'lucide-vue-next'
import AppLayout from '@/components/layout/AppLayout.vue'
import {
  ApproveRejectActions,
  DetailSheet,
  EmptyState,
  FormField,
  FormSheet,
  ListRow,
  PageTabs,
} from '@/components/shared'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useConfirm, useFormat, useFormValidation, type PageTab } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'

interface PendingMembership {
  id: string
  operatorId: string
  branchId: string
  operator?: {
    id: string
    callSign?: string
    fullName?: string
    user?: { id: string; fullName?: string } | null
  }
  branch?: { id: string; name: string }
  createdAt: string
}

interface BranchRequests {
  branchId: string
  branchName: string
  pendingMemberships: PendingMembership[]
}

interface PasswordResetRequest {
  id: string
  callSign: string
  operatorId: string | null
  status: string
  createdAt: string
  operator?: { callSign: string; fullName?: string }
}

interface AdminCallSignRequest {
  id: string
  type: 'renewal' | 'historical' | 'registration'
  status: string
  callSign: string
  validFrom: string | null
  validTo: string | null
  createdAt: string
  user: { id: string; fullName?: string }
  currentCallSign: string
  recordCount: number
  conflict: boolean
  incomingDmrId: number | null
}

interface AdminPendingResponse {
  membershipRequests: BranchRequests[]
  passwordResetRequests: PasswordResetRequest[]
  callSignRequests?: AdminCallSignRequest[]
}

const { t } = useI18n()
const { date } = useFormat()
const confirm = useConfirm()
const refreshPendingRequestsCount = inject<() => Promise<void>>('refreshPendingRequestsCount', () => Promise.resolve())
const isLoading = ref(true)
const loadFailed = ref(false)
const membershipRequests = ref<BranchRequests[]>([])
const passwordResetRequests = ref<PasswordResetRequest[]>([])
const callSignRequests = ref<AdminCallSignRequest[]>([])
const callSignConflictIds = ref<Record<string, boolean>>({})
/** The request being sent, and which of its two buttons started it. */
type Processing = { id: string; action: 'approve' | 'reject' }
function processingOf(current: Processing | null, id: string) {
  return current?.id === id ? current.action : null
}
const processingCallSign = ref<Processing | null>(null)
/** The request shown in the details sheet. */
const selected = ref<{ kind: 'membership' | 'callSign' | 'password'; id: string } | null>(null)
const showDetailSheet = ref(false)
type RejectTarget =
  | { kind: 'callSign'; requestId: string }
  | { kind: 'membership'; branchId: string; membershipId: string }
const showRejectSheet = ref(false)
const rejectTarget = ref<RejectTarget | null>(null)
const rejectReasonText = ref('')
const processingMembership = ref<Processing | null>(null)
const processingPasswordReset = ref<Processing | null>(null)
const approveRole = ref<Record<string, string>>({})
/** Default tab, decided once on the first load so the open tab does not jump when a request is approved. */
const defaultTab = ref<string | null>(null)

const showApprovePwSheet = ref(false)
const pendingApprovePwId = ref<string | null>(null)
const approvePwNewPassword = ref('')
const approvePwConfirmPassword = ref('')

async function fetchPending(options: { silent?: boolean } = {}) {
  if (!options.silent) {
    isLoading.value = true
    loadFailed.value = false
  }
  try {
    const data = await api.get<AdminPendingResponse>('/auth/admin/pending-requests')
    membershipRequests.value = data.membershipRequests || []
    passwordResetRequests.value = data.passwordResetRequests || []
    callSignRequests.value = data.callSignRequests || []
    callSignConflictIds.value = {}
    if (defaultTab.value === null) defaultTab.value = firstTabWithRequests()
  } catch (e) {
    if (options.silent) toast.error(translateError((e as ApiError).message))
    else loadFailed.value = true
  } finally {
    if (!options.silent) isLoading.value = false
  }
}

async function approveMembership(branchId: string, membershipId: string) {
  const role = approveRole.value[membershipId]
  if (!role) return
  const confirmed = await confirm({
    title: t('admin.approveConfirmTitle'),
    description: t('admin.approveConfirmDescription'),
    confirmLabel: t('admin.approve'),
  })
  if (!confirmed) return
  processingMembership.value = { id: membershipId, action: 'approve' }
  try {
    await api.patch(`/branches/${branchId}/members/${membershipId}/approve`, { role })
    toast.success(t('admin.roleUpdated'))
    closeDetails(membershipId)
    await fetchPending()
    await refreshPendingRequestsCount?.()
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    processingMembership.value = null
  }
}

function openRejectSheet(target: RejectTarget) {
  rejectTarget.value = target
  rejectReasonText.value = ''
  showRejectSheet.value = true
}

const rejectSheetTitle = computed(() =>
  rejectTarget.value?.kind === 'membership' ? t('admin.rejectConfirmTitle') : t('admin.callSignRejectConfirmTitle')
)
const rejectSheetDescription = computed(() =>
  rejectTarget.value?.kind === 'membership'
    ? t('admin.rejectConfirmDescription')
    : t('admin.callSignRejectConfirmDescription')
)

function confirmReject() {
  const target = rejectTarget.value
  if (!target) return
  showRejectSheet.value = false
  rejectTarget.value = null
  if (target.kind === 'membership') void rejectMembership(target.branchId, target.membershipId)
  else void rejectCallSignRequest(target.requestId)
}

async function rejectMembership(branchId: string, membershipId: string) {
  const reason = rejectReasonText.value || undefined
  processingMembership.value = { id: membershipId, action: 'reject' }
  try {
    await api.patch(`/branches/${branchId}/members/${membershipId}/reject`, { rejectionReason: reason })
    toast.success(t('admin.membershipRejected'))
    closeDetails(membershipId)
    await fetchPending()
    await refreshPendingRequestsCount?.()
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    processingMembership.value = null
  }
}

const approvePwValidation = useFormValidation(
  {
    newPassword: [(value: string) => value.length >= 6 || t('admin.passwordTooShort')],
    confirmPassword: [
      (value: string) => !!value || t('form.validation.required'),
      (value: string) => value === approvePwNewPassword.value || t('admin.passwordMismatch'),
    ],
  },
  { newPassword: approvePwNewPassword, confirmPassword: approvePwConfirmPassword },
)

function openApprovePwSheet(requestId: string) {
  pendingApprovePwId.value = requestId
  approvePwNewPassword.value = ''
  approvePwConfirmPassword.value = ''
  approvePwValidation.resetValidation()
  showApprovePwSheet.value = true
}

async function confirmApprovePasswordReset() {
  const requestId = pendingApprovePwId.value
  if (!requestId || !approvePwValidation.submitForm()) return
  showApprovePwSheet.value = false
  pendingApprovePwId.value = null
  processingPasswordReset.value = { id: requestId, action: 'approve' }
  try {
    await api.post(`/auth/password-reset-requests/${requestId}/approve`, {
      newPassword: approvePwNewPassword.value,
    })
    toast.success(t('admin.passwordReset'))
    closeDetails(requestId)
    passwordResetRequests.value = passwordResetRequests.value.filter((r) => r.id !== requestId)
    await refreshPendingRequestsCount?.()
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    processingPasswordReset.value = null
  }
  approvePwNewPassword.value = ''
  approvePwConfirmPassword.value = ''
}

async function rejectPasswordReset(requestId: string) {
  const confirmed = await confirm({
    title: t('admin.rejectPasswordResetConfirmTitle'),
    description: t('admin.rejectPasswordResetConfirmDescription'),
    confirmLabel: t('admin.reject'),
  })
  if (!confirmed) return
  processingPasswordReset.value = { id: requestId, action: 'reject' }
  try {
    await api.post(`/auth/password-reset-requests/${requestId}/reject`)
    toast.success(t('admin.passwordResetRejected'))
    closeDetails(requestId)
    passwordResetRequests.value = passwordResetRequests.value.filter((r) => r.id !== requestId)
    await refreshPendingRequestsCount?.()
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    processingPasswordReset.value = null
  }
}

function getCallSignTypeLabel(type: AdminCallSignRequest['type']): string {
  if (type === 'renewal') return t('admin.callSignTypeRenewal')
  if (type === 'historical') return t('admin.callSignTypeHistorical')
  return t('admin.callSignTypeRegistration')
}

function getCallSignRequestedLabel(r: AdminCallSignRequest): string {
  return r.type === 'renewal' ? `${r.currentCallSign} → ${r.callSign}` : r.callSign
}

function getCallSignDatesLabel(r: AdminCallSignRequest): string | null {
  if (r.type === 'registration') return null
  const from = date(r.validFrom)
  const to = date(r.validTo)
  if (r.type === 'renewal') return t('admin.callSignRenewalDates', { validFrom: from, validTo: to })
  return t('admin.callSignHistoricalDates', { validFrom: from, validTo: to })
}

function isCallSignConflict(r: AdminCallSignRequest): boolean {
  return r.conflict || !!callSignConflictIds.value[r.id]
}

async function approveCallSignRequest(r: AdminCallSignRequest) {
  processingCallSign.value = { id: r.id, action: 'approve' }
  try {
    await api.post(`/call-sign-requests/${r.id}/approve`)
    toast.success(t('admin.callSignApproved'))
    closeDetails(r.id)
    callSignRequests.value = callSignRequests.value.filter((x) => x.id !== r.id)
    await fetchPending({ silent: true })
    await refreshPendingRequestsCount?.()
  } catch (e) {
    const err = e as ApiError
    if (err.statusCode === 409) {
      callSignConflictIds.value = { ...callSignConflictIds.value, [r.id]: true }
    } else {
      await fetchPending({ silent: true })
    }
    toast.error(translateError(err.message))
  } finally {
    processingCallSign.value = null
  }
}

async function rejectCallSignRequest(requestId: string) {
  const reason = rejectReasonText.value.trim() || undefined
  processingCallSign.value = { id: requestId, action: 'reject' }
  try {
    await api.post(`/call-sign-requests/${requestId}/reject`, { reason })
    toast.success(t('admin.callSignRejected'))
    closeDetails(requestId)
    callSignRequests.value = callSignRequests.value.filter((x) => x.id !== requestId)
    await fetchPending({ silent: true })
    await refreshPendingRequestsCount?.()
  } catch (e) {
    const err = e as ApiError
    await fetchPending({ silent: true })
    toast.error(translateError(err.message))
  } finally {
    processingCallSign.value = null
  }
}

function memberName(m: PendingMembership): string {
  return m.operator?.user?.fullName || m.operator?.fullName || m.operator?.callSign || m.id.slice(0, 8)
}

/** "Call sign · date" under the name; the call sign is left out when it already is the title. */
function rowSubtitle(name: string, callSign: string | undefined, createdAt: string): string {
  return [callSign === name ? '' : callSign, date(createdAt)].filter(Boolean).join(' · ')
}

function openDetails(kind: 'membership' | 'callSign' | 'password', id: string) {
  selected.value = { kind, id }
  showDetailSheet.value = true
}

function closeDetails(id: string) {
  if (selected.value?.id === id) showDetailSheet.value = false
}

const selectedMembership = computed(() => {
  if (selected.value?.kind !== 'membership') return undefined
  for (const branch of membershipRequests.value) {
    const membership = branch.pendingMemberships.find((m) => m.id === selected.value?.id)
    if (membership) return { ...membership, branchId: branch.branchId, branchName: branch.branchName }
  }
  return undefined
})
const selectedCallSign = computed(() =>
  selected.value?.kind === 'callSign' ? callSignRequests.value.find((r) => r.id === selected.value?.id) : undefined
)
const selectedPassword = computed(() =>
  selected.value?.kind === 'password' ? passwordResetRequests.value.find((r) => r.id === selected.value?.id) : undefined
)

/** Title, subtitle and labelled values of the request in the details sheet. */
const details = computed(() => {
  const m = selectedMembership.value
  if (m) {
    return {
      title: memberName(m),
      description: t('list.req.membership'),
      items: [
        { label: t('list.req.callSign'), value: m.operator?.callSign },
        { label: t('list.req.branch'), value: m.branchName },
        { label: t('list.req.date'), value: date(m.createdAt) },
      ],
    }
  }
  const c = selectedCallSign.value
  if (c) {
    return {
      title: c.user.fullName || c.currentCallSign,
      description: getCallSignTypeLabel(c.type),
      items: [
        { label: t('list.req.callSign'), value: getCallSignRequestedLabel(c) },
        { label: t('list.req.date'), value: date(c.createdAt) },
        { label: t('list.req.note'), value: callSignNotes(c) },
      ],
    }
  }
  const p = selectedPassword.value
  if (p) {
    return {
      title: p.operator?.fullName || p.callSign,
      description: t('list.req.passwordReset'),
      items: [
        { label: t('list.req.callSign'), value: p.callSign },
        { label: t('list.req.date'), value: date(p.createdAt) },
      ],
    }
  }
  return undefined
})

function callSignNotes(r: AdminCallSignRequest): string {
  return [
    getCallSignDatesLabel(r),
    r.recordCount ? t('admin.callSignRecordCount', { recordCount: r.recordCount }) : '',
    r.incomingDmrId ? t('admin.callSignIncomingDmrId', { incomingDmrId: r.incomingDmrId }) : '',
    isCallSignConflict(r) ? t('admin.callSignConflict') : '',
  ].filter(Boolean).join(' · ')
}

const branchesWithMembershipRequests = computed(() =>
  membershipRequests.value.filter((b) => b.pendingMemberships.length > 0)
)
const totalPendingCount = computed(() => {
  const membership = branchesWithMembershipRequests.value.reduce(
    (sum, b) => sum + b.pendingMemberships.length,
    0
  )
  return membership + passwordResetRequests.value.length + callSignRequests.value.length
})
const hasAnyRequests = computed(() => totalPendingCount.value > 0)
const membershipCount = computed(() =>
  branchesWithMembershipRequests.value.reduce((s, b) => s + b.pendingMemberships.length, 0)
)

/** The first tab (in tab order) that has requests, else Üyelik. */
function firstTabWithRequests(): string {
  if (membershipCount.value > 0) return 'membership'
  if (callSignRequests.value.length > 0) return 'call-sign'
  if (passwordResetRequests.value.length > 0) return 'password-reset'
  return 'membership'
}

/** Counts stay undefined until the first response, so no `0` shows while loading. */
const pageTabs = computed<PageTab[]>(() => [
  {
    value: 'membership',
    label: t('tabs.membership'),
    count: isLoading.value ? undefined : membershipCount.value,
    countTone: membershipCount.value > 0 ? 'warning' : 'default',
  },
  {
    value: 'call-sign',
    label: t('tabs.callSign'),
    count: isLoading.value ? undefined : callSignRequests.value.length,
    countTone: callSignRequests.value.length > 0 ? 'warning' : 'default',
  },
  {
    value: 'password-reset',
    label: t('tabs.passwordReset'),
    count: isLoading.value ? undefined : passwordResetRequests.value.length,
    countTone: passwordResetRequests.value.length > 0 ? 'warning' : 'default',
  },
])

onMounted(fetchPending)
</script>

<template>
  <AppLayout :title="t('admin.pendingRequests')">
    <!-- Loading -->
    <div v-if="isLoading" class="grid grid-cols-1 gap-8 xl:grid-cols-2">
      <div class="space-y-4">
        <Skeleton class="h-5 w-40" />
        <Skeleton class="h-4 w-full" />
        <div class="space-y-2">
          <Skeleton v-for="i in 3" :key="i" class="h-20 rounded-lg" />
        </div>
      </div>
      <div class="space-y-4">
        <Skeleton class="h-5 w-44" />
        <Skeleton class="h-4 w-full" />
        <div class="space-y-2">
          <Skeleton v-for="i in 2" :key="i" class="h-16 rounded-lg" />
        </div>
      </div>
    </div>

    <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchPending()" />

    <!-- Empty -->
    <EmptyState v-else-if="!hasAnyRequests" :icon="CheckCircle2" :message="t('admin.allCaughtUp')" />

    <!-- Content -->
    <PageTabs
      v-else
      :tabs="pageTabs"
      :default-value="defaultTab ?? 'membership'"
      :ready="defaultTab !== null"
    >
      <!-- Membership -->
      <template #membership>
        <p class="text-xs text-muted-foreground mb-4">
          {{ t('admin.membershipRequestsDescription') }}
        </p>

        <div v-if="branchesWithMembershipRequests.length > 0" class="space-y-3">
          <div
            v-for="branch in branchesWithMembershipRequests"
            :key="branch.branchId"
          >
            <ListRow
              v-for="m in branch.pendingMemberships"
              :key="m.id"
              :title="memberName(m)"
              :subtitle="rowSubtitle(memberName(m), m.operator?.callSign, m.createdAt)"
              :fields="[{ label: t('list.req.branch'), value: branch.branchName, width: 'lg' }]"
              :status="[{ label: t('list.value.pending'), tone: 'warning' }]"
              clickable
              @select="openDetails('membership', m.id)"
            />
          </div>
        </div>
        <EmptyState v-else compact :message="t('admin.noMembershipRequests')" />
      </template>

      <!-- Call sign -->
      <template #call-sign>
        <p class="text-xs text-muted-foreground mb-4">
          {{ t('admin.callSignRequestsDescription') }}
        </p>

        <div v-if="callSignRequests.length > 0" class="space-y-2">
          <ListRow
            v-for="req in callSignRequests"
            :key="req.id"
            :title="req.user.fullName || req.currentCallSign"
            :subtitle="rowSubtitle(req.user.fullName || req.currentCallSign, getCallSignRequestedLabel(req), req.createdAt)"
            :fields="[{ label: t('list.p7.type'), value: getCallSignTypeLabel(req.type), width: 'lg' }]"
            :status="[{ label: t('list.value.pending'), tone: 'warning' }]"
            :description="isCallSignConflict(req) ? t('admin.callSignConflict') : undefined"
            clickable
            @select="openDetails('callSign', req.id)"
          />
        </div>
        <EmptyState v-else compact :message="t('admin.noCallSignRequests')" />
      </template>

      <!-- Password reset -->
      <template #password-reset>
        <p class="text-xs text-muted-foreground mb-4">
          {{ t('admin.passwordResetRequestsDescription') }}
        </p>

        <div v-if="passwordResetRequests.length > 0" class="space-y-2">
          <ListRow
            v-for="req in passwordResetRequests"
            :key="req.id"
            :title="req.operator?.fullName || req.callSign"
            :subtitle="rowSubtitle(req.operator?.fullName || req.callSign, req.callSign, req.createdAt)"
            :fields="[{ label: t('list.p7.type'), value: t('list.req.passwordReset'), width: 'lg' }]"
            :status="[{ label: t('list.value.pending'), tone: 'warning' }]"
            clickable
            @select="openDetails('password', req.id)"
          />
        </div>
        <EmptyState v-else compact :message="t('admin.noPasswordResetRequests')" />
      </template>
    </PageTabs>

    <!-- Details and actions of one request -->
    <DetailSheet
      v-model:open="showDetailSheet"
      size="sm"
      :title="details?.title ?? ''"
      :description="details?.description"
      body-class="space-y-4"
    >
      <dl class="space-y-3">
        <template v-for="item in details?.items" :key="item.label">
          <div v-if="item.value">
            <dt class="text-xs text-muted-foreground">{{ item.label }}</dt>
            <dd class="text-sm break-words">{{ item.value }}</dd>
          </div>
        </template>
      </dl>
      <FormField
        v-if="selectedMembership"
        v-slot="{ field }"
        :label="t('list.field.role')"
        :hint="approveRole[selectedMembership.id] ? undefined : t('admin.selectRoleToApprove')"
      >
        <Select
          :model-value="approveRole[selectedMembership.id] ?? ''"
          @update:model-value="(v) => (approveRole[selectedMembership!.id] = v ? String(v) : '')"
        >
          <SelectTrigger v-bind="field" class="w-full">
            <SelectValue :placeholder="t('admin.selectRole')" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="role in ['volunteer', 'member', 'admin', 'president']" :key="role" :value="role">
              {{ t(`roles.${role}`) }}
            </SelectItem>
          </SelectContent>
        </Select>
      </FormField>
      <template #footer>
        <ApproveRejectActions
          v-if="selectedMembership"
          :processing="processingOf(processingMembership, selectedMembership.id)"
          :approve-disabled="!approveRole[selectedMembership.id]"
          @approve="approveMembership(selectedMembership.branchId, selectedMembership.id)"
          @reject="openRejectSheet({ kind: 'membership', branchId: selectedMembership.branchId, membershipId: selectedMembership.id })"
        />
        <ApproveRejectActions
          v-else-if="selectedCallSign"
          :processing="processingOf(processingCallSign, selectedCallSign.id)"
          :approve-disabled="isCallSignConflict(selectedCallSign)"
          @approve="approveCallSignRequest(selectedCallSign)"
          @reject="openRejectSheet({ kind: 'callSign', requestId: selectedCallSign.id })"
        />
        <ApproveRejectActions
          v-else-if="selectedPassword"
          :processing="processingOf(processingPasswordReset, selectedPassword.id)"
          @approve="openApprovePwSheet(selectedPassword.id)"
          @reject="rejectPasswordReset(selectedPassword.id)"
        />
      </template>
    </DetailSheet>

    <!-- Membership and call sign reject: optional reason -->
    <FormSheet
      v-model:open="showRejectSheet"
      size="sm"
      :title="rejectSheetTitle"
      :description="rejectSheetDescription"
      :submit-label="t('admin.reject')"
      destructive
      @submit="confirmReject"
    >
      <FormField id="rejectReason" v-slot="{ field }" :label="t('memberships.rejectionReason')">
        <Textarea
          v-bind="field"
          v-model="rejectReasonText"
          :placeholder="t('admin.rejectionReasonOptional')"
        />
      </FormField>
    </FormSheet>

    <!-- Password reset approve: set temporary password -->
    <FormSheet
      v-model:open="showApprovePwSheet"
      size="sm"
      :title="t('admin.approvePasswordResetConfirmTitle')"
      :description="t('admin.approvePasswordResetSheetDescription', { callSign: passwordResetRequests.find(r => r.id === pendingApprovePwId)?.callSign || '' })"
      :submit-label="t('admin.approve')"
      :submitting="processingPasswordReset !== null"
      @submit="confirmApprovePasswordReset"
    >
      <!-- Enter does not submit: setting someone else's password takes an explicit button press. -->
      <FormField
        id="approvePwNew"
        v-slot="{ field }"
        :label="t('admin.newPassword')"
        required
        :error="approvePwValidation.errorOf('newPassword')"
        @blur="approvePwValidation.touchField('newPassword')"
      >
        <Input
          v-bind="field"
          v-model="approvePwNewPassword"
          type="password"
          :placeholder="t('admin.newPasswordPlaceholder')"
          @keydown.enter.prevent
        />
      </FormField>
      <FormField
        id="approvePwConfirm"
        v-slot="{ field }"
        :label="t('admin.confirmPassword')"
        required
        :error="approvePwValidation.errorOf('confirmPassword')"
        @blur="approvePwValidation.touchField('confirmPassword')"
      >
        <Input
          v-bind="field"
          v-model="approvePwConfirmPassword"
          type="password"
          :placeholder="t('admin.confirmPasswordPlaceholder')"
          @keydown.enter.prevent
        />
      </FormField>
    </FormSheet>
  </AppLayout>
</template>
