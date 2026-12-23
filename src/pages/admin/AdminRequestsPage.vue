<script setup lang="ts">
import { computed, inject, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import { Building2, Check, CheckCircle2, ChevronRight, Key, Radio, X } from 'lucide-vue-next'
import AppLayout from '@/components/layout/AppLayout.vue'
import { EmptyState, FormField, FormSheet, SectionHeader, StatusBadge } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useConfirm, useDateFormat, useFormValidation } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { Card } from '@/components/ui/card'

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
const router = useRouter()
const { formatDateSimple } = useDateFormat()
const confirm = useConfirm()
const refreshPendingRequestsCount = inject<() => Promise<void>>('refreshPendingRequestsCount', () => Promise.resolve())
const isLoading = ref(true)
const membershipRequests = ref<BranchRequests[]>([])
const passwordResetRequests = ref<PasswordResetRequest[]>([])
const callSignRequests = ref<AdminCallSignRequest[]>([])
const callSignConflictIds = ref<Record<string, boolean>>({})
const processingCallSignId = ref<string | null>(null)
const showRejectCallSignDialog = ref(false)
const pendingRejectCallSignId = ref<string | null>(null)
const callSignRejectReason = ref('')
const processingMembershipId = ref<string | null>(null)
const processingPasswordResetId = ref<string | null>(null)
const rejectReason = ref<Record<string, string>>({})
const approveRole = ref<Record<string, string>>({})

const showApprovePwSheet = ref(false)
const pendingApprovePwId = ref<string | null>(null)
const approvePwNewPassword = ref('')
const approvePwConfirmPassword = ref('')

async function fetchPending(options: { silent?: boolean } = {}) {
  if (!options.silent) isLoading.value = true
  try {
    const data = await api.get<AdminPendingResponse>('/auth/admin/pending-requests')
    membershipRequests.value = data.membershipRequests || []
    passwordResetRequests.value = data.passwordResetRequests || []
    callSignRequests.value = data.callSignRequests || []
    callSignConflictIds.value = {}
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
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
  processingMembershipId.value = membershipId
  try {
    await api.patch(`/branches/${branchId}/members/${membershipId}/approve`, { role })
    toast.success(t('admin.roleUpdated'))
    await fetchPending()
    await refreshPendingRequestsCount?.()
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    processingMembershipId.value = null
  }
}

async function rejectMembership(branchId: string, membershipId: string) {
  const confirmed = await confirm({
    title: t('admin.rejectConfirmTitle'),
    description: t('admin.rejectConfirmDescription'),
    confirmLabel: t('admin.reject'),
  })
  if (!confirmed) return
  const reason = rejectReason.value[membershipId] || undefined
  processingMembershipId.value = membershipId
  try {
    await api.patch(`/branches/${branchId}/members/${membershipId}/reject`, { rejectionReason: reason })
    toast.success(t('admin.membershipRejected'))
    await fetchPending()
    await refreshPendingRequestsCount?.()
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    processingMembershipId.value = null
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
  processingPasswordResetId.value = requestId
  try {
    await api.post(`/auth/password-reset-requests/${requestId}/approve`, {
      newPassword: approvePwNewPassword.value,
    })
    toast.success(t('admin.passwordReset'))
    passwordResetRequests.value = passwordResetRequests.value.filter((r) => r.id !== requestId)
    await refreshPendingRequestsCount?.()
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    processingPasswordResetId.value = null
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
  processingPasswordResetId.value = requestId
  try {
    await api.post(`/auth/password-reset-requests/${requestId}/reject`)
    toast.success(t('admin.passwordResetRejected'))
    passwordResetRequests.value = passwordResetRequests.value.filter((r) => r.id !== requestId)
    await refreshPendingRequestsCount?.()
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    processingPasswordResetId.value = null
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
  const from = formatDateSimple(r.validFrom)
  const to = formatDateSimple(r.validTo)
  if (r.type === 'renewal') return t('admin.callSignRenewalDates', { validFrom: from, validTo: to })
  return t('admin.callSignHistoricalDates', { validFrom: from, validTo: to })
}

function isCallSignConflict(r: AdminCallSignRequest): boolean {
  return r.conflict || !!callSignConflictIds.value[r.id]
}

async function approveCallSignRequest(r: AdminCallSignRequest) {
  processingCallSignId.value = r.id
  try {
    await api.post(`/call-sign-requests/${r.id}/approve`)
    toast.success(t('admin.callSignApproved'))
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
    processingCallSignId.value = null
  }
}

function openRejectCallSignDialog(requestId: string) {
  pendingRejectCallSignId.value = requestId
  callSignRejectReason.value = ''
  showRejectCallSignDialog.value = true
}

async function confirmRejectCallSignRequest() {
  const requestId = pendingRejectCallSignId.value
  if (!requestId) return
  const reason = callSignRejectReason.value.trim() || undefined
  showRejectCallSignDialog.value = false
  pendingRejectCallSignId.value = null
  processingCallSignId.value = requestId
  try {
    await api.post(`/call-sign-requests/${requestId}/reject`, { reason })
    toast.success(t('admin.callSignRejected'))
    callSignRequests.value = callSignRequests.value.filter((x) => x.id !== requestId)
    await fetchPending({ silent: true })
    await refreshPendingRequestsCount?.()
  } catch (e) {
    const err = e as ApiError
    await fetchPending({ silent: true })
    toast.error(translateError(err.message))
  } finally {
    processingCallSignId.value = null
  }
}

function getMemberLabel(m: PendingMembership): string {
  if (m.operator?.callSign) return m.operator.callSign
  return m.operator?.fullName || m.operator?.user?.fullName || m.id.slice(0, 8)
}

function getOperatorProfilePath(m: PendingMembership): string | null {
  const id = m.operator?.id
  return id ? `/operators/${id}` : null
}

function goToOperatorProfile(m: PendingMembership) {
  const path = getOperatorProfilePath(m)
  if (path) router.push(path)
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

function hasSelectedRole(membershipId: string): boolean {
  return !!approveRole.value[membershipId]
}

onMounted(fetchPending)
</script>

<template>
  <AppLayout :title="t('admin.pendingRequests')">
    <!-- Loading -->
    <div v-if="isLoading" class="grid grid-cols-1 gap-8 xl:grid-cols-2">
      <div class="space-y-4">
        <div class="h-5 w-40 bg-muted rounded-md animate-pulse" />
        <div class="h-4 w-full bg-muted rounded-md animate-pulse" />
        <div class="space-y-2">
          <div v-for="i in 3" :key="i" class="h-20 rounded-lg border bg-muted/30 animate-pulse" />
        </div>
      </div>
      <div class="space-y-4">
        <div class="h-5 w-44 bg-muted rounded-md animate-pulse" />
        <div class="h-4 w-full bg-muted rounded-md animate-pulse" />
        <div class="space-y-2">
          <div v-for="i in 2" :key="i" class="h-16 rounded-lg border bg-muted/30 animate-pulse" />
        </div>
      </div>
    </div>

    <!-- Empty -->
    <EmptyState v-else-if="!hasAnyRequests" :icon="CheckCircle2" :message="t('admin.allCaughtUp')" />

    <!-- Content -->
    <div v-else class="grid grid-cols-1 gap-8 xl:grid-cols-2">
      <!-- Membership -->
      <section>
        <SectionHeader as="h2" :icon="Building2" class="mb-2">
          {{ t('admin.membershipRequests') }}
          <span v-if="membershipCount > 0" class="font-normal">({{ membershipCount }})</span>
        </SectionHeader>
        <p class="text-xs text-muted-foreground mb-4">
          {{ t('admin.membershipRequestsDescription') }}
        </p>

        <div v-if="branchesWithMembershipRequests.length > 0" class="space-y-3">
          <Card compact
            v-for="branch in branchesWithMembershipRequests"
            :key="branch.branchId"
            class="gap-0 overflow-hidden p-0"
          >
            <p class="border-b px-3 py-2 text-sm font-medium text-foreground">
              {{ branch.branchName }}
            </p>
            <ul class="divide-y divide-border/50">
              <li
                v-for="m in branch.pendingMemberships"
                :key="m.id"
                class="px-3 py-3 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,2fr)] gap-x-4 gap-y-2 items-start"
              >
                <!-- Sütun 1 - Satır 1: Operatör etiketi + çağrı işareti + ad + tarih -->
                <div class="min-w-0 flex flex-col gap-2">
                  <label class="text-xs text-muted-foreground">{{ t('admin.operator') }}</label>
                  <div class="min-w-0 text-sm leading-8">
                    <span class="font-medium font-mono text-foreground">{{ getMemberLabel(m) }}</span>
                    <template v-if="m.operator?.user?.fullName || m.operator?.fullName">
                      <span class="text-muted-foreground mx-1">·</span>
                      <span class="text-xs text-muted-foreground">{{
                        m.operator?.user?.fullName || m.operator?.fullName
                      }}</span>
                    </template>
                    <span class="text-muted-foreground mx-1">·</span>
                    <span class="text-xs text-muted-foreground">{{ formatDateSimple(m.createdAt) }}</span>
                  </div>
                  <!-- Sütun 1 - Satır 2: Detay butonu -->
                  <Button
                    v-if="getOperatorProfilePath(m)"
                    variant="outline"
                    size="sm"
                    class="self-start"
                    @click="goToOperatorProfile(m)"
                  >
                    <ChevronRight class="size-3.5" />
                    {{ t('common.detail') }}
                  </Button>
                  <div v-else class="h-8" />
                </div>
                <!-- Sütun 2 - Satır 1: Rol + Select, Satır 2: Onayla -->
                <div class="flex flex-col gap-1.5 min-w-0">
                  <label class="text-xs text-muted-foreground">{{ t('memberships.role') }}</label>
                  <Select
                    :model-value="approveRole[m.id] ?? ''"
                    @update:model-value="(v) => (approveRole[m.id] = v ? String(v) : '')"
                  >
                    <SelectTrigger class="h-8 w-full">
                      <SelectValue :placeholder="t('admin.selectRole')" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="volunteer">{{ t('roles.volunteer') }}</SelectItem>
                      <SelectItem value="member">{{ t('roles.member') }}</SelectItem>
                      <SelectItem value="admin">{{ t('roles.admin') }}</SelectItem>
                      <SelectItem value="president">{{ t('roles.president') }}</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    variant="outline"
                    size="sm"
                    class="h-8 w-full justify-start"
                    :disabled="processingMembershipId === m.id || !hasSelectedRole(m.id)"
                    @click="approveMembership(branch.branchId, m.id)"
                  >
                    <Check class="size-4" />
                    {{ t('admin.approve') }}
                  </Button>
                </div>
                <!-- Sütun 3 - Satır 1: Red sebebi + Input, Satır 2: Reddet -->
                <div class="flex flex-col gap-1.5 min-w-0">
                  <label :for="`reject-reason-${m.id}`" class="text-xs text-muted-foreground">{{ t('memberships.rejectionReason') }}</label>
                  <Input
                    :id="`reject-reason-${m.id}`"
                    v-model="rejectReason[m.id]"
                    class="h-8 w-full text-xs"
                    :aria-label="t('admin.rejectionReasonOptional')"
                  />
                  <Button
                    variant="destructive"
                    size="sm"
                    class="h-8 w-full justify-start"
                    :disabled="processingMembershipId === m.id"
                    @click="rejectMembership(branch.branchId, m.id)"
                  >
                    <X class="size-4" />
                    {{ t('admin.reject') }}
                  </Button>
                </div>
              </li>
            </ul>
          </Card>
        </div>
        <EmptyState v-else compact :message="t('admin.noMembershipRequests')" />
      </section>

      <!-- Call sign -->
      <section>
        <SectionHeader as="h2" :icon="Radio" class="mb-2">
          {{ t('admin.callSignRequests') }}
          <span v-if="callSignRequests.length > 0" class="font-normal">({{ callSignRequests.length }})</span>
        </SectionHeader>
        <p class="text-xs text-muted-foreground mb-4">
          {{ t('admin.callSignRequestsDescription') }}
        </p>

        <div v-if="callSignRequests.length > 0" class="space-y-2">
          <Card compact
            v-for="req in callSignRequests"
            :key="req.id"
            class="sm:flex-row sm:items-start sm:justify-between sm:gap-4"
          >
            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <StatusBadge>{{ getCallSignTypeLabel(req.type) }}</StatusBadge>
                <span class="text-sm text-foreground">{{ req.user.fullName }}</span>
                <span class="text-xs text-muted-foreground font-mono">{{ req.currentCallSign }}</span>
              </div>
              <p class="font-medium font-mono text-foreground">{{ getCallSignRequestedLabel(req) }}</p>
              <p v-if="getCallSignDatesLabel(req)" class="text-xs text-muted-foreground">
                {{ getCallSignDatesLabel(req) }}
              </p>
              <p v-if="req.recordCount > 0" class="text-xs text-muted-foreground">
                {{ t('admin.callSignRecordCount', { recordCount: req.recordCount }) }}
              </p>
              <p v-if="req.incomingDmrId" class="text-xs text-muted-foreground">
                {{ t('admin.callSignIncomingDmrId', { incomingDmrId: req.incomingDmrId }) }}
              </p>
              <p v-if="isCallSignConflict(req)" class="text-xs text-destructive">
                {{ t('admin.callSignConflict') }}
              </p>
            </div>
            <div class="flex flex-wrap gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                :disabled="processingCallSignId === req.id || isCallSignConflict(req)"
                @click="approveCallSignRequest(req)"
              >
                <Check class="size-4" />
                {{ t('admin.approve') }}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                :disabled="processingCallSignId === req.id"
                @click="openRejectCallSignDialog(req.id)"
              >
                <X class="size-4" />
                {{ t('admin.reject') }}
              </Button>
            </div>
          </Card>
        </div>
        <EmptyState v-else compact :message="t('admin.noCallSignRequests')" />
      </section>

      <!-- Password reset -->
      <section>
        <SectionHeader as="h2" :icon="Key" class="mb-2">
          {{ t('admin.passwordResetRequests') }}
          <span v-if="passwordResetRequests.length > 0" class="font-normal">({{ passwordResetRequests.length }})</span>
        </SectionHeader>
        <p class="text-xs text-muted-foreground mb-4">
          {{ t('admin.passwordResetRequestsDescription') }}
        </p>

        <div v-if="passwordResetRequests.length > 0" class="space-y-2">
          <Card compact
            v-for="req in passwordResetRequests"
            :key="req.id"
            class="sm:flex-row sm:items-center sm:justify-between sm:gap-4"
          >
            <div class="min-w-0 flex-1">
              <p class="font-medium font-mono text-foreground">{{ req.callSign }}</p>
              <p v-if="req.operator?.fullName" class="text-xs text-muted-foreground truncate">
                {{ req.operator.fullName }}
              </p>
            </div>
            <div class="flex flex-wrap gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                :disabled="processingPasswordResetId === req.id"
                @click="openApprovePwSheet(req.id)"
              >
                <Check class="size-4" />
                {{ t('admin.approve') }}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                :disabled="processingPasswordResetId === req.id"
                @click="rejectPasswordReset(req.id)"
              >
                <X class="size-4" />
                {{ t('admin.reject') }}
              </Button>
            </div>
          </Card>
        </div>
        <EmptyState v-else compact :message="t('admin.noPasswordResetRequests')" />
      </section>
    </div>

    <!-- Call sign reject: a Dialog, not ConfirmDialog, so focus starts on the reason field -->
    <Dialog :open="showRejectCallSignDialog" @update:open="showRejectCallSignDialog = $event">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ t('admin.callSignRejectConfirmTitle') }}</DialogTitle>
          <DialogDescription>{{ t('admin.callSignRejectConfirmDescription') }}</DialogDescription>
        </DialogHeader>
        <FormField id="callSignRejectReason" v-slot="{ field }" :label="t('memberships.rejectionReason')">
          <Input
            v-bind="field"
            v-model="callSignRejectReason"
            :placeholder="t('admin.rejectionReasonOptional')"
          />
        </FormField>
        <DialogFooter>
          <Button variant="outline" @click="showRejectCallSignDialog = false">{{ t('common.cancel') }}</Button>
          <Button variant="destructive-solid" @click="confirmRejectCallSignRequest">
            {{ t('admin.reject') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <!-- Password reset approve: set temporary password -->
    <FormSheet
      v-model:open="showApprovePwSheet"
      :title="t('admin.approvePasswordResetConfirmTitle')"
      :description="t('admin.approvePasswordResetSheetDescription', { callSign: passwordResetRequests.find(r => r.id === pendingApprovePwId)?.callSign || '' })"
      :submit-label="t('admin.approve')"
      :submitting="processingPasswordResetId !== null"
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
