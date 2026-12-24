<script setup lang="ts">
import type { ListFilter } from '@/lib/filters'
import { ref, computed, onMounted, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Award, Building2, Calendar, ChevronRight, Download, Ear, Edit, History, Key, Mail, Maximize2, Package, Radio, Signal, Trash2, TrendingUp, UserCircle, Users } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import EquipmentRow from '@/components/inventory/EquipmentRow.vue'
import EquipmentDetailSheet from '@/components/inventory/EquipmentDetailSheet.vue'
import EditEquipmentSheet from '@/components/inventory/EditEquipmentSheet.vue'
import BranchMembershipRow from '@/components/branches/BranchMembershipRow.vue'
import {
  ConfirmDialog,
  DetailPageSkeleton,
  EmptyState,
  IconButton,
  RowLinkButton,
  ListCountLine,
  ListGroupHeader,
  ListRow,
  ListRowSkeleton,
  ListToolbar,
  LoadMoreButton,
  LocatorMapPreview,
  PageTabs,
  SectionHeader,
  StatusBadge,
  ActionMenu,
  type ActionMenuItem,
} from '@/components/shared'
import { useAsyncStaleGuard, useFormat, useListQuery, type PageTab } from '@/composables'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import AppLayout from '@/components/layout/AppLayout.vue'
import ResetPasswordSheet from '@/components/admin/ResetPasswordSheet.vue'
import EditOperatorAdminSheet from '@/components/operators/EditOperatorAdminSheet.vue'
import ContestAwardList from '@/components/contests/ContestAwardList.vue'
import UserDetailedInfoAdminSheet from '@/components/profile/UserDetailedInfoAdminSheet.vue'
import { useAuthStore } from '@/stores/auth'
import type { ContestAward } from '@/types/contest'
import { UserAvatar } from '@/components/ui/user-avatar'
import CertificateFilledPreview from '@/components/certificates/CertificateFilledPreview.vue'
import CertificateViewer from '@/components/certificates/CertificateViewer.vue'
import { api, loadFailureState, type ApiError, type LoadState } from '@/lib/api'
import { formatCallSign } from '@/lib/formatters'
import { translateError } from '@/i18n'
import { matchesTurkishSearch } from '@/lib/turkish-search'
import { useCertificateAssets } from '@/composables/useCertificateAssets'
import { type CallSignPeriod, formatCallSignPeriod } from '@/types/call-sign'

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
  deleteBlockers?: ('user' | 'scheduler' | 'managed' | 'attended')[]
  user?: {
    id: string
    fullName?: string
    email?: string
    role?: string
    createdAt?: string
    picture?: string
    expertiseAreas?: string[]
    trainings?: { title: string; institution?: string; year?: number }[]
  }
}

interface OperatorStats {
  attendedNets: number
  managedNets: number
  streak: number
  averageReadability: number
  averageSignal: number
}

interface OperatorNetItem {
  id: string
  name: string
  date: string
  role: 'attended' | 'managed'
  attendeeCount?: number
}

interface UserBranchMembership {
  id: string
  operatorId: string
  branchId: string
  role: string
  status: string
  branch: {
    id: string
    name: string
    isHeadquarters: boolean
  }
}

interface OperatorCertificateItem {
  attendeeId: string
  netId: string
  netName: string
  netDate: string
  branchName: string
  certificateTemplateId: string
}

const { t } = useI18n()
const { date } = useFormat()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const operator = ref<Operator | null>(null)
const stats = ref<OperatorStats | null>(null)
const recentNets = ref<OperatorNetItem[]>([])
const memberships = ref<UserBranchMembership[]>([])
const loadState = ref<LoadState>('loading')
const statsFailed = ref(false)
const netsFailed = ref(false)
const membershipsFailed = ref(false)
const certificatesFailed = ref(false)
const isLoadingStats = ref(true)
const isLoadingNets = ref(true)
const isLoadingMoreNets = ref(false)
const isLoadingMemberships = ref(true)
const showEditSheet = ref(false)
const showDetailedInfoSheet = ref(false)
const showDeleteDialog = ref(false)
const isDeleting = ref(false)
const showResetPasswordSheet = ref(false)
const netsPageSize = 6
const hasMoreNets = ref(true)
const certificates = ref<OperatorCertificateItem[]>([])
const isLoadingCertificates = ref(false)
const certificatePreviewDialogCert = ref<OperatorCertificateItem | null>(null)
const formerCallSigns = ref<CallSignPeriod[]>([])
// Totals for the tab counts stay null until the first response.
const certificateCount = ref<number | null>(null)
// The page holds the awards: the list is remounted on each visit to its tab and must not refetch.
const awards = ref<ContestAward[]>([])
const isLoadingAwards = ref(true)
const awardsFailed = ref(false)
const awardsGuard = useAsyncStaleGuard()
/** null while the awards load; a failed load counts as no rows */
const awardListCount = computed(() => isLoadingAwards.value ? null : awards.value.length)
const awardCount = computed(() => awardsFailed.value ? null : awardListCount.value)

const {
  certificatePreviews,
  isLoadingCertificatePreviews,
  downloadingAttendeeId,
  loadCertificatePreviews,
  resetCertificatePreviews,
  downloadCertificate,
} = useCertificateAssets()

const downloadProfileCertificate = (item: OperatorCertificateItem) => {
  return downloadCertificate(item, {
    successMessage: t('certificates.downloadSuccess'),
    fallbackFilename: (cert) => `${(cert.netName || 'certificate').replace(/[/\\?%*:|"<>]/g, '-')}-certificate.pdf`,
  })
}

const equipmentItems = ref<any[]>([])
const equipmentTotal = ref<number | null>(null)
const equipmentLoading = ref(false)
const equipmentFailed = ref(false)
const detailEquipmentId = ref<string | null>(null)
const showDetailSheet = ref(false)
const editingEquipmentId = ref<string | null>(null)
const showEditEquipmentSheet = ref(false)

const operatorId = computed(() => route.params.id as string)
const isEquipmentOwner = computed(() => authStore.user?.operator?.id === operatorId.value)

const canEdit = computed(() => authStore.canManageRequestQueues)

const canViewSensitive = computed(() => {
  if (!operator.value?.user?.id) return false
  if (authStore.isSuperAdmin) return true
  if (authStore.user?.id === operator.value.user.id) return true
  
  // Check if current user is an admin of ANY branch that the viewed user is also a member of
  const viewedUserBranchIds = memberships.value.map(m => m.branchId)
  const currentUserBranchMemberships = authStore.user?.branchMemberships || []
  
  const isBranchAdmin = currentUserBranchMemberships.some(
    m =>
      (m.role === 'admin' || m.role === 'president') &&
      viewedUserBranchIds.includes(m.branchId),
  )

  return isBranchAdmin
})

const hasUserAccount = computed(() => !!operator.value?.user?.id)

const formatMemberSince = computed(() => {
  return date(operator.value?.user?.createdAt)
})

const formattedCallSign = computed(() => {
  if (!operator.value) return ''
  return formatCallSign(operator.value)
})

const displayName = computed(() => {
  if (!operator.value) return ''
  return operator.value.user?.fullName || operator.value.fullName || ''
})

const gridSquareForMap = computed(() =>
  operator.value?.gridSquare?.trim() ?? null
)

function onLocatorMapClick() {
  if (gridSquareForMap.value) {
    router.push({ path: '/map', query: { locator: gridSquareForMap.value } })
  } else if (canEdit.value) {
    showEditSheet.value = true
  }
}

const fetchOperator = async () => {
  try {
    operator.value = await api.get<Operator>(`/operator/${operatorId.value}`)
    loadState.value = 'ready'
  } catch (error) {
    loadState.value = loadFailureState(error)
  }
}

const fetchStats = async () => {
  isLoadingStats.value = true
  statsFailed.value = false
  try {
    stats.value = await api.get<OperatorStats>(`/operator/${operatorId.value}/stats`)
  } catch {
    statsFailed.value = true
  } finally {
    isLoadingStats.value = false
  }
}

const fetchMemberships = async () => {
  isLoadingMemberships.value = true
  membershipsFailed.value = false
  try {
    memberships.value = await api.get<UserBranchMembership[]>(
      `/operator/${operatorId.value}/memberships`
    )
  } catch {
    membershipsFailed.value = true
  } finally {
    isLoadingMemberships.value = false
  }
}

const fetchFormerCallSigns = async () => {
  try {
    formerCallSigns.value = await api.get<CallSignPeriod[]>(
      `/operator/${operatorId.value}/call-signs`
    )
  } catch {
    formerCallSigns.value = []
  }
}

const fetchCertificates = async () => {
  isLoadingCertificates.value = true
  certificatesFailed.value = false
  resetCertificatePreviews()
  try {
    certificates.value = await api.get<OperatorCertificateItem[]>(
      `/operator/${operatorId.value}/certificates`
    )
    certificateCount.value = certificates.value.length
    await loadCertificatePreviews(certificates.value)
  } catch {
    certificateCount.value = null
    certificates.value = []
    resetCertificatePreviews()
    certificatesFailed.value = true
  } finally {
    isLoadingCertificates.value = false
  }
}

const fetchAwards = async () => {
  const token = awardsGuard.beginReplace()
  isLoadingAwards.value = true
  awardsFailed.value = false
  try {
    const items = await api.get<ContestAward[]>(`/operator/${operatorId.value}/contest-awards`)
    if (!awardsGuard.isCurrent(token)) return
    awards.value = items
  } catch {
    if (!awardsGuard.isCurrent(token)) return
    awards.value = []
    awardsFailed.value = true
  }
  isLoadingAwards.value = false
}

// Recent nets are filtered on the client; only the branch goes to the API (#182, D62).
const netsQuery = useListQuery(
  { search: '', branchId: '', role: '' },
  { allowed: { role: ['managed', 'attended'] } },
)
const netsGuard = useAsyncStaleGuard()

const approvedMemberships = computed(() =>
  memberships.value.filter(m => m.status === 'approved' && m.branch)
)

/** Branch preselected until the user picks one: the own current branch, else the first. */
const preferredBranchId = computed(() => {
  const approved = approvedMemberships.value
  const isOwn = authStore.user?.operator?.id === operatorId.value
  const currentId = authStore.user?.currentBranchId
  if (isOwn && currentId && approved.some(m => m.branchId === currentId)) return currentId
  return approved[0]?.branchId ?? 'all'
})
const netsBranchId = computed(() => netsQuery.applied.value.branchId || preferredBranchId.value)

const fetchRecentNets = async (append = false) => {
  const token = append ? netsGuard.beginAppend() : netsGuard.beginReplace()
  if (append) {
    isLoadingMoreNets.value = true
  } else {
    isLoadingNets.value = true
    netsFailed.value = false
  }

  try {
    const offset = append ? recentNets.value.length : 0
    const params = new URLSearchParams()
    params.set('limit', String(netsPageSize))
    params.set('offset', String(offset))
    if (netsBranchId.value !== 'all') {
      params.set('branchId', netsBranchId.value)
    }
    const newNets = await api.get<OperatorNetItem[]>(
      `/operator/${operatorId.value}/recent-nets?${params.toString()}`
    )

    if (!netsGuard.isCurrent(token)) return
    if (append) {
      recentNets.value = [...recentNets.value, ...newNets]
    } else {
      recentNets.value = newNets
    }

    hasMoreNets.value = newNets.length === netsPageSize
  } catch (error) {
    if (!netsGuard.isCurrent(token)) return
    if (append) toast.error(translateError((error as ApiError).message))
    else {
      recentNets.value = []
      netsFailed.value = true
    }
  } finally {
    if (netsGuard.isCurrent(token)) {
      isLoadingNets.value = false
      isLoadingMoreNets.value = false
    }
  }
}

const loadMoreNets = () => {
  fetchRecentNets(true)
}

watch(() => netsQuery.applied.value.branchId, () => {
  if (isLoadingMemberships.value) return
  recentNets.value = []
  fetchRecentNets()
})

const goToNet = (netId: string) => {
  router.push(`/nets/${netId}`)
}

const handleEditClick = () => {
  showEditSheet.value = true
}

const handleDeleteClick = () => {
  showDeleteDialog.value = true
}

const headerActions = computed<ActionMenuItem[]>(() => {
  const op = operator.value
  if (!op) return []
  const items: ActionMenuItem[] = []
  if (canEdit.value) {
    items.push({ key: 'edit', label: t('common.edit'), icon: Edit, onSelect: handleEditClick })
  }
  if (authStore.hasRole('admin') && op.user?.id) {
    items.push({ key: 'resetPassword', label: t('admin.resetPassword'), icon: Key, onSelect: () => { showResetPasswordSheet.value = true } })
  }
  if (canEdit.value && (op.deleteBlockers?.length ?? 0) === 0) {
    items.push({ key: 'delete', label: t('operators.deleteOperator'), icon: Trash2, destructive: true, loading: isDeleting.value, onSelect: handleDeleteClick })
  }
  return items
})

const confirmDelete = async () => {
  if (!operator.value) return
  isDeleting.value = true
  try {
    await api.delete(`/operator/${operator.value.id}`)
    toast.success(t('operators.deleteOperatorSuccess'))
    router.push('/operators')
  } catch (error: any) {
    console.error('Failed to delete operator:', error)
    toast.error(translateError(error.message || 'error.serverError'))
  } finally {
    isDeleting.value = false
    showDeleteDialog.value = false
  }
}

const handleOperatorUpdated = () => {
  fetchOperator()
}

function handleEquipmentClick(id: string) {
  detailEquipmentId.value = id
  showDetailSheet.value = true
}

function handleEquipmentDetailEdit() {
  showDetailSheet.value = false
  if (detailEquipmentId.value) {
    editingEquipmentId.value = detailEquipmentId.value
    showEditEquipmentSheet.value = true
  }
}

function handleEquipmentDetailDeleted() {
  showDetailSheet.value = false
  detailEquipmentId.value = null
  fetchEquipment()
}

function handleEquipmentChanged() {
  showEditEquipmentSheet.value = false
  editingEquipmentId.value = null
  fetchEquipment()
}

const searchedNets = computed(() => {
  const search = netsQuery.state.search
  if (!search) return recentNets.value
  return recentNets.value.filter(n => matchesTurkishSearch(n.name, search))
})

const filteredNets = computed(() => {
  const role = netsQuery.state.role
  return role ? searchedNets.value.filter(n => n.role === role) : searchedNets.value
})

const netRoleLabel = (role: OperatorNetItem['role']) =>
  t(role === 'managed' ? 'operators.managed' : 'operators.attended')

const netFilters = computed<ListFilter[]>(() => [
  {
    key: 'branchId',
    label: t('list.filter.branch'),
    value: netsQuery.state.branchId || preferredBranchId.value,
    defaultValue: preferredBranchId.value,
    options: [
      { value: 'all', label: t('list.all') },
      ...approvedMemberships.value.map(m => ({ value: m.branchId, label: m.branch.name })),
    ],
    collapses: true,
  },
  {
    key: 'role',
    label: t('list.filter.role'),
    value: netsQuery.state.role,
    options: [
      { value: '', label: t('list.all') },
      ...(['managed', 'attended'] as const).map(role => ({
        value: role,
        label: netRoleLabel(role),
        count: searchedNets.value.filter(n => n.role === role).length,
      })),
    ],
  },
])

const fetchEquipment = async () => {
  equipmentLoading.value = true
  equipmentFailed.value = false
  try {
    const response = await api.get<{ data: any[]; total: number }>(
      `/equipment/operator/${operatorId.value}?pageSize=6`
    )
    equipmentItems.value = response.data
    equipmentTotal.value = response.total
  } catch {
    equipmentItems.value = []
    equipmentTotal.value = null
    equipmentFailed.value = true
  } finally {
    equipmentLoading.value = false
  }
}

const tabs = computed<PageTab[]>(() => [
  { value: 'overview', label: t('tabs.overview') },
  { value: 'nets', label: t('tabs.nets') },
  {
    value: 'certificates',
    label: t('tabs.certificates'),
    count: certificateCount.value === null || awardCount.value === null
      ? undefined
      : certificateCount.value + awardCount.value,
  },
  { value: 'inventory', label: t('tabs.inventory'), count: equipmentTotal.value },
  {
    value: 'branches',
    label: t('tabs.branches'),
    count: isLoadingMemberships.value || membershipsFailed.value
      ? undefined
      : approvedMemberships.value.length,
  },
])

async function loadPage() {
  loadState.value = 'loading'
  await fetchOperator()
  if ((loadState.value as LoadState) !== 'ready') return
  fetchStats()
  fetchCertificates()
  fetchAwards()
  fetchFormerCallSigns()
  fetchEquipment()
  await fetchMemberships()
  fetchRecentNets()
}

onMounted(loadPage)
</script>

<template>
  <AppLayout :title="formattedCallSign || t('operators.profile')" :breadcrumb-label="formattedCallSign || '...'">
    <template #actions>
      <ActionMenu v-if="operator && headerActions.length" :actions="headerActions" :visible="2" size="default" />
    </template>

    <div class="space-y-6">
      <template v-if="loadState === 'loading'">
        <div class="flex flex-col sm:flex-row gap-6">
          <Skeleton class="size-24 rounded-full shrink-0 self-center sm:self-start" />
          <div class="flex-1 space-y-3">
            <Skeleton class="h-7 w-32 mx-auto sm:mx-0" />
            <Skeleton class="h-5 w-48 mx-auto sm:mx-0" />
            <Skeleton class="h-4 w-40 mx-auto sm:mx-0" />
          </div>
        </div>
        <DetailPageSkeleton :sections="2" />
      </template>

      <EmptyState v-else-if="loadState === 'notFound'" :message="t('error.notFound')">
        <template #action>
          <Button as-child variant="outline" size="sm">
            <RouterLink to="/operators">{{ t('common.backToList') }}</RouterLink>
          </Button>
        </template>
      </EmptyState>

      <EmptyState v-else-if="loadState === 'error' || !operator" variant="error" @retry="loadPage" />

      <template v-else>
        <div class="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
          <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
            <div class="flex justify-center sm:justify-start shrink-0">
              <UserAvatar :picture="operator.user?.picture" class="size-24" />
            </div>
            <div class="min-w-0 flex-1 space-y-3">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="min-w-0 flex-1">
                  <p class="text-2xl font-bold">{{ formattedCallSign }}</p>
                  <p class="text-lg text-muted-foreground">{{ displayName }}</p>
                </div>
              </div>
              <div v-if="canEdit && operator.deleteBlockers?.length" class="text-xs text-muted-foreground">
                <p v-for="blocker in operator.deleteBlockers" :key="blocker">{{ t(`operators.deleteBlocked.${blocker}`) }}</p>
              </div>
              <div class="flex flex-wrap items-start justify-between gap-3 text-sm text-muted-foreground">
                <div class="flex min-w-0 flex-1 flex-col gap-y-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-1">
                  <span v-if="hasUserAccount && formatMemberSince" class="flex items-center gap-1.5">
                    <Calendar class="size-4 shrink-0" />
                    {{ formatMemberSince }}
                  </span>
                  <span v-if="operator.user?.email" class="flex items-center gap-1.5">
                    <Mail class="size-4 shrink-0" />
                    {{ operator.user.email }}
                  </span>
                </div>
              </div>

              <!-- Inline Expertise Areas -->
              <div v-if="operator.user?.expertiseAreas?.length" class="mt-3 space-y-1.5">
                <p class="text-3xs font-bold uppercase tracking-wider text-muted-foreground/70">{{ t('account.expertiseAreas') }}</p>
                <div class="flex flex-wrap gap-1.5">
                  <StatusBadge v-for="area in operator.user.expertiseAreas" :key="area">
                    {{ area }}
                  </StatusBadge>
                </div>
              </div>

              <!-- Inline Trainings -->
              <div v-if="operator.user?.trainings?.length" class="mt-4 space-y-1.5">
                <p class="text-3xs font-bold uppercase tracking-wider text-muted-foreground/70">{{ t('account.trainings') }}</p>
                <div class="flex flex-wrap gap-3">
                  <div v-for="(training, idx) in operator.user.trainings" :key="idx" 
                    class="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/30 px-2 py-1 rounded-md border">
                    <Award class="size-3.5 text-primary/70" />
                    <span class="font-medium text-foreground/80">{{ training.title }}</span>
                    <span v-if="training.year" class="opacity-60">• {{ training.year }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="min-w-0 space-y-3">
            <div class="flex flex-wrap items-center justify-end gap-2">
              <div class="min-w-0 flex-1">
                <p class="text-xs text-muted-foreground">{{ t('profile.dmrId') }}</p>
                <p class="text-sm font-medium font-mono">{{ operator.dmrId || '-' }}</p>
              </div>
              <Button
                v-if="canEdit"
                variant="outline"
                size="sm"
                @click="showEditSheet = true"
              >
                <Edit class="size-4" />
                {{ t('common.edit') }}
              </Button>
            </div>
            <p class="text-xs text-muted-foreground">{{ t('profile.qth') }}</p>
            <LocatorMapPreview
              :grid-square="gridSquareForMap"
              @click="onLocatorMapClick"
            />
          </div>
        </div>

        <PageTabs :tabs="tabs" default-value="overview">
          <template #overview>
            <template v-if="formerCallSigns.length">
              <section>
                <SectionHeader :icon="History" :title="t('account.formerCallSignsPublic')" />
                <ul class="space-y-1 text-sm">
                  <li v-for="(period, idx) in formerCallSigns" :key="idx">{{ formatCallSignPeriod(period, date) }}</li>
                </ul>
              </section>
              <Separator class="my-8" />
            </template>

            <section v-if="canViewSensitive" class="space-y-4">
              <button
                type="button"
                class="w-full flex items-center gap-5 p-6 rounded-lg border bg-muted/20 hover:bg-muted/40 hover:border-primary/30 transition-all duration-200 group"
                @click="showDetailedInfoSheet = true"
              >
                <div
                  class="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary group-hover:bg-primary/15 transition-colors"
                >
                  <UserCircle class="size-8" />
                </div>
                <div class="min-w-0 flex-1 text-left">
                  <SectionHeader :title="t('account.detailedInfo')" class="mb-0 group-hover:*:text-primary *:transition-colors" />
                  <p class="text-sm text-muted-foreground mt-0.5">
                    {{ t('account.detailedInfoProfileDesc') }}
                  </p>
                </div>
                <ChevronRight
                  class="size-5 shrink-0 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all"
                />
              </button>
            </section>

            <Separator v-if="canViewSensitive" class="my-8" />

            <section>
              <SectionHeader :icon="TrendingUp" :title="t('operators.netStatistics')" />

              <div v-if="isLoadingStats" class="grid grid-cols-3 sm:grid-cols-5 gap-4">
                <div v-for="i in 5" :key="i" class="text-center">
                  <Skeleton class="h-8 w-12 mx-auto" />
                  <Skeleton class="h-4 w-16 mx-auto mt-1" />
                </div>
              </div>

              <EmptyState v-else-if="statsFailed" compact variant="error" @retry="fetchStats" />

              <div v-else-if="stats" class="grid grid-cols-3 sm:grid-cols-5 gap-4 text-center">
                <div>
                  <div class="flex items-center justify-center gap-1 text-2xl font-bold">
                    <Users class="size-5 text-muted-foreground" />
                    {{ stats.attendedNets }}
                  </div>
                  <p class="text-xs text-muted-foreground">{{ t('operators.attended') }}</p>
                </div>
                <div>
                  <div class="flex items-center justify-center gap-1 text-2xl font-bold">
                    <Radio class="size-5 text-muted-foreground" />
                    {{ stats.managedNets }}
                  </div>
                  <p class="text-xs text-muted-foreground">{{ t('operators.managed') }}</p>
                </div>
                <div>
                  <div class="flex items-center justify-center gap-1 text-2xl font-bold">
                    <TrendingUp class="size-5 text-muted-foreground" />
                    {{ stats.streak }}
                  </div>
                  <p class="text-xs text-muted-foreground">{{ t('operators.streak') }}</p>
                </div>
                <div class="hidden sm:block">
                  <div class="flex items-center justify-center gap-1 text-2xl font-bold">
                    <Ear class="size-5 text-muted-foreground" />
                    {{ stats.averageReadability || '—' }}
                  </div>
                  <p class="text-xs text-muted-foreground">{{ t('operators.readability') }}</p>
                </div>
                <div class="hidden sm:block">
                  <div class="flex items-center justify-center gap-1 text-2xl font-bold">
                    <Signal class="size-5 text-muted-foreground" />
                    {{ stats.averageSignal || '—' }}
                  </div>
                  <p class="text-xs text-muted-foreground">{{ t('operators.signal') }}</p>
                </div>
              </div>
            </section>
          </template>

          <template #nets>
            <ListToolbar
              v-model:search="netsQuery.state.search"
              :search-placeholder="t('list.search.net')"
              :filters="netFilters"
              :total="filteredNets.length"
              :entity="t('list.entity.net')"
              @change="netsQuery.set"
            />
            <ListCountLine
              :shown="filteredNets.length"
              :total="recentNets.length"
              :entity="t('list.entity.net')"
              :loading="isLoadingNets || netsFailed"
            />

            <ListRowSkeleton v-if="isLoadingNets" :count="6" />

            <EmptyState v-else-if="netsFailed" compact variant="error" @retry="fetchRecentNets()" />

            <EmptyState
              v-else-if="filteredNets.length === 0"
              compact
              :message="recentNets.length === 0 ? t('operators.noNets') : t('common.noResults')"
            />

            <div v-else>
              <ListRow
                v-for="net in filteredNets"
                :key="net.id"
                :title="net.name"
                :subtitle="date(net.date)"
                :fields="[{ label: t('list.field.role'), value: netRoleLabel(net.role) }]"
              >
                <template #actions>
                  <RowLinkButton :to="`/nets/${net.id}`" :label="t('profile.viewNet')" />
                </template>
              </ListRow>
            </div>

            <div v-if="!isLoadingNets && hasMoreNets && recentNets.length > 0" class="flex justify-center pt-4">
              <LoadMoreButton :loading="isLoadingMoreNets" @load-more="loadMoreNets" />
            </div>
          </template>

          <template #certificates>
            <ListCountLine
              v-if="!isLoadingCertificates && !certificatesFailed && certificates.length + (awardListCount ?? 0) > 0"
              :total="certificates.length + (awardListCount ?? 0)"
              :entity="t('list.p7.certificates')"
            />
            <ListGroupHeader
              v-if="(awardListCount ?? 0) > 0"
              :label="t('certificates.groupAchievement')"
              :count="awardListCount ?? 0"
            />
            <ContestAwardList
              v-if="operatorId"
              continuation
              :operator-id="operatorId"
              :provided="{ items: awards, isLoading: isLoadingAwards, failed: awardsFailed }"
              @retry="fetchAwards"
            />

            <ListRowSkeleton v-if="isLoadingCertificates" :count="3" media="left" />
            <EmptyState v-else-if="certificatesFailed" compact variant="error" @retry="fetchCertificates" />
            <EmptyState v-else-if="certificates.length === 0 && awardListCount === 0" compact :message="t('profile.certificatesEmpty')" />
            <div v-else-if="certificates.length">
              <ListGroupHeader :label="t('certificates.groupParticipation')" :count="certificates.length" />
              <ListRow
                v-for="cert in certificates"
                :key="cert.attendeeId"
                :title="cert.netName"
                :subtitle="`${date(cert.netDate)} · ${cert.branchName}`"
                :fields="[{ label: t('list.p7.place'), value: [operator.city, operator.district].filter(Boolean).join(' / ') || '—', priority: 2 }]"
                :media="{ src: certificatePreviews[cert.attendeeId]?.imagePath || '', alt: cert.netName, side: 'left' }"
                :menu="[{ key: 'view-net', label: t('profile.viewNet'), icon: Radio, onSelect: () => goToNet(cert.netId) }]"
              >
                <template #media>
                  <div class="h-13.5 w-18 shrink-0 overflow-hidden rounded border bg-muted/20 lg:h-18 lg:w-24">
                    <CertificateFilledPreview
                      v-if="certificatePreviews[cert.attendeeId]"
                      :image-path="certificatePreviews[cert.attendeeId]!.imagePath"
                      :elements="certificatePreviews[cert.attendeeId]!.elements"
                      :placeholders="certificatePreviews[cert.attendeeId]!.placeholders"
                      :max-height="72"
                      class="size-full pointer-events-none"
                    />
                    <div v-else class="flex size-full items-center justify-center"><Award class="size-6 text-primary/70" /></div>
                  </div>
                </template>
                <template #actions>
                  <IconButton :label="t('certificates.previewFull')" @click="certificatePreviewDialogCert = cert">
                    <Maximize2 class="size-4" />
                  </IconButton>
                  <IconButton :label="t('contests.download')" :loading="downloadingAttendeeId === cert.attendeeId" @click="downloadProfileCertificate(cert)">
                    <Download class="size-4" />
                  </IconButton>
                </template>
              </ListRow>
            </div>
          </template>

          <template #inventory>
            <ListRowSkeleton v-if="equipmentLoading" :count="3" />

            <EmptyState v-else-if="equipmentFailed" compact variant="error" @retry="fetchEquipment" />

            <EmptyState
              v-else-if="equipmentTotal === 0"
              compact
              :icon="Package"
              :message="t('inventory.noEquipmentYet')"
            />

            <template v-else>
              <div>
                <EquipmentRow
                  v-for="eq in equipmentItems"
                  :key="eq.id"
                  :equipment="eq"
                  @select="handleEquipmentClick"
                />
              </div>

              <div v-if="(equipmentTotal ?? 0) > 6" class="mt-4">
                <router-link :to="`/operators/${route.params.id}/inventory`" class="text-sm text-primary hover:underline flex items-center gap-1">
                  {{ t('inventory.viewAll') }} ({{ equipmentTotal }})
                  <ChevronRight class="size-4" />
                </router-link>
              </div>
            </template>
          </template>

          <template #branches>
            <ListRowSkeleton v-if="isLoadingMemberships" :count="2" />

            <EmptyState v-else-if="membershipsFailed" compact variant="error" @retry="fetchMemberships" />

            <EmptyState
              v-else-if="approvedMemberships.length === 0"
              compact
              :icon="Building2"
              :message="t('memberships.noMemberships')"
            />

            <template v-else>
              <ListCountLine :total="approvedMemberships.length" :entity="t('list.entity.branch')" />
              <BranchMembershipRow
                v-for="m in approvedMemberships"
                :key="m.id"
                :branch-id="m.branchId"
                :branch-name="m.branch.name"
                :role="m.role"
                :global-role="operator?.user?.role"
                :status="m.status"
              />
            </template>
          </template>
        </PageTabs>
      </template>

      <EditOperatorAdminSheet
        v-if="operator"
        v-model:open="showEditSheet"
        :operator="operator"
        @updated="handleOperatorUpdated"
      />

      <UserDetailedInfoAdminSheet
        v-if="operator?.user?.id"
        v-model:open="showDetailedInfoSheet"
        :user-id="operator.user.id"
      />

      <ResetPasswordSheet
        v-if="operator?.user?.id"
        v-model:open="showResetPasswordSheet"
        :user-id="operator.user.id"
        :call-sign="formattedCallSign"
      />

      <EquipmentDetailSheet
        :open="showDetailSheet"
        :equipment-id="detailEquipmentId"
        :can-edit="isEquipmentOwner"
        @update:open="showDetailSheet = $event"
        @edit="handleEquipmentDetailEdit"
        @deleted="handleEquipmentDetailDeleted"
      />

      <EditEquipmentSheet
        :open="showEditEquipmentSheet"
        :equipment-id="editingEquipmentId"
        @update:open="showEditEquipmentSheet = $event"
        @updated="handleEquipmentChanged"
        @deleted="handleEquipmentChanged"
      />

      <ConfirmDialog
        v-model:open="showDeleteDialog"
        :title="t('operators.deleteOperator')"
        :description="t('operators.deleteOperatorConfirm')"
        :confirm-label="t('common.delete')"
        destructive
        :loading="isDeleting"
        @confirm="confirmDelete"
      />

      <CertificateViewer
        :open="!!certificatePreviewDialogCert"
        :certificate="certificatePreviewDialogCert"
        :net-id="certificatePreviewDialogCert?.netId"
        :preview="certificatePreviewDialogCert ? certificatePreviews[certificatePreviewDialogCert.attendeeId] ?? null : null"
        :is-loading="isLoadingCertificatePreviews"
        :is-downloading="downloadingAttendeeId === certificatePreviewDialogCert?.attendeeId"
        @update:open="(v) => !v && (certificatePreviewDialogCert = null)"
        @download="certificatePreviewDialogCert && downloadProfileCertificate(certificatePreviewDialogCert)"
        @view-net="certificatePreviewDialogCert && goToNet(certificatePreviewDialogCert.netId)"
      />
    </div>
  </AppLayout>
</template>
