<script setup lang="ts">
import { filterChip } from '@/lib/filters'
import { computed, onMounted, ref, toRaw, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Award, CalendarRange, ChevronRight, Edit, Mail, MapPin, Package, Phone, Plus, Radio, TowerControl, Trash2, Users } from 'lucide-vue-next'
import EditBranchSheet from '@/components/branches/EditBranchSheet.vue'
import AddMemberSheet from '@/components/branches/AddMemberSheet.vue'
import EquipmentCard from '@/components/inventory/EquipmentCard.vue'
import EquipmentCardSkeleton from '@/components/inventory/EquipmentCardSkeleton.vue'
import EquipmentDetailSheet from '@/components/inventory/EquipmentDetailSheet.vue'
import CertificateTemplateCard from '@/components/certificates/CertificateTemplateCard.vue'
import CreateCertificateTemplateSheet from '@/components/certificates/CreateCertificateTemplateSheet.vue'
import EditCertificateTemplateSheet from '@/components/certificates/EditCertificateTemplateSheet.vue'
import type { CertificateTemplate } from '@/components/certificates/EditCertificateTemplateSheet.vue'
import CreateCommChannelSheet from '@/components/infrastructure/CreateCommChannelSheet.vue'
import EditCommChannelSheet from '@/components/infrastructure/EditCommChannelSheet.vue'
import CreateNetSheet from '@/components/nets/CreateNetSheet.vue'
import EditNetSchedulerSheet from '@/components/nets/EditNetSchedulerSheet.vue'
import SchedulerCard from '@/components/nets/SchedulerCard.vue'
import PastSchedulersSection from '@/components/nets/PastSchedulersSection.vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import CommunityModule from '@/components/dashboard/CommunityModule.vue'
import NetsAttendeesTrendWidget from '@/components/dashboard/widgets/NetsAttendeesTrendWidget.vue'
import {
  AlertBanner,
  CommunicationChannelCard,
  CommunicationChannelCardSkeleton,
  ConfirmDialog,
  DetailSheet,
  EmptyState,
  FilterBar,
  FormField,
  LoadMoreButton,
  MemberCard,
  NetCard,
  NetCardSkeleton,
  DetailPageSkeleton,
  SearchInput,
  SectionHeader,
  StatusBadge,
  ActionMenu,
  type ActionMenuItem,
} from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useAsyncStaleGuard, usePersistedFilters } from '@/composables'
import { useAuthStore } from '@/stores/auth'
import { translateError } from '@/i18n'
import { api, loadFailureState, type ApiError, type LoadState } from '@/lib/api'
import { formatCallSign, formatCommunicationChannelLabel } from '@/lib/formatters'
import { MEMBERSHIP_STATUS_TONE } from '@/lib/status-tones'
import { buildTutorialContent } from '@/lib/tutorial-content'
import type { CommunicationChannel } from '@/types/communication-channel'

interface BranchCallSign {
  id: string
  callSign: string
  isDefault: boolean
}

interface Branch {
  id: string
  name: string
  type: 'branch' | 'representative'
  isHeadquarters: boolean
  isActive: boolean
  city?: string
  address?: string
  phone?: string
  email?: string
  callSigns: BranchCallSign[]
  createdAt: string
}

interface BranchMember {
  id: string
  operatorId: string
  branchId: string
  role: string
  operator?: {
    id: string
    callSign?: string
    prefix?: string
    suffix?: string
    fullName?: string
    user?: {
      id: string
      fullName?: string
      picture?: string
      globalRole?: string
    } | null
  }
}

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const membersListGuard = useAsyncStaleGuard()
const branchChannelsListGuard = useAsyncStaleGuard()
const branchNetsListGuard = useAsyncStaleGuard()
const branchSchedulersListGuard = useAsyncStaleGuard()

const branch = ref<Branch | null>(null)
const loadState = ref<LoadState>('loading')
const membersFailed = ref(false)
const channelsFailed = ref(false)
const templatesFailed = ref(false)
const netsFailed = ref(false)
const schedulersFailed = ref(false)
const equipmentFailed = ref(false)
const isEditSheetOpen = ref(false)
const showAddMemberSheet = ref(false)
const showDeleteDialog = ref(false)
const isDeleting = ref(false)
const deleteBranchNameConfirm = ref('')

const communityStats = ref<any>(null)
const isLoadingCommunity = ref(false)

const channels = ref<CommunicationChannel[]>([])
const channelsTotal = ref(0)
const channelPage = ref(1)
const channelPageSize = 6
const hasMoreChannels = ref(true)
const isLoadingChannels = ref(true)
const isLoadingMoreChannels = ref(false)
const channelSearch = ref('')
const channelTypeFilter = ref<string>('all')
const isCreateChannelSheetOpen = ref(false)
const isEditChannelSheetOpen = ref(false)
const selectedChannel = ref<CommunicationChannel | null>(null)
const showDeleteChannelDialog = ref(false)
const isDeletingChannel = ref(false)
const showTutorialDialog = ref(false)
const tutorialContent = ref({ title: '', content: '' })
const tutorialTitle = ref('')
const members = ref<BranchMember[]>([])
const membersTotal = ref(0)
const membersPage = ref(1)
const membersPageSize = 6
const hasMoreMembers = ref(true)
const isLoadingMembers = ref(true)
const isLoadingMoreMembers = ref(false)
const loadMoreMembersFailed = ref(false)
const membersSearch = ref('')
const membersRoleFilter = ref<string>('all')
const updatingRoleMembershipId = ref<string | null>(null)
const showRemoveMemberDialog = ref(false)
const memberToRemove = ref<BranchMember | null>(null)
const isRemovingMember = ref(false)
const isJoining = ref(false)
const userMembership = ref<{ status: string; role?: string; rejectionReason?: string | null } | null>(null)

const nets = ref<any[]>([])
const netsTotal = ref(0)
const netsPage = ref(1)
const netsPageSize = 6
const hasMoreNets = ref(true)
const isLoadingNets = ref(true)
const isLoadingMoreNets = ref(false)
const netsSearch = ref('')
const netsStatusFilter = ref<string>('all')
const isCreateNetSheetOpen = ref(false)
const certificateTemplates = ref<CertificateTemplate[]>([])
const isLoadingCertificateTemplates = ref(false)
const isCreateCertificateTemplateSheetOpen = ref(false)
const isEditCertificateTemplateSheetOpen = ref(false)
const selectedCertificateTemplate = ref<CertificateTemplate | null>(null)
const showDeleteCertificateTemplateDialog = ref(false)
const isDeletingCertificateTemplate = ref(false)
const netsUsingCertificateTemplate = ref<{ id: string; name: string }[]>([])
const contestsUsingCertificateTemplate = ref<{ id: string; name: string }[]>([])
const schedulers = ref<any[]>([])
const isLoadingSchedulers = ref(false)
const isLoadingMoreSchedulers = ref(false)
const loadMoreSchedulersFailed = ref(false)
const schedulersTotal = ref(0)
const hasMoreSchedulers = ref(false)
const schedulerRefreshKey = ref(0)
const SCHEDULER_PAGE_SIZE = 6
const selectedSchedulerId = ref<string | null>(null)
const isEditSchedulerSheetOpen = ref(false)

const branchEquipment = ref<any[]>([])
const branchEquipmentTotal = ref(0)
const branchEquipmentLoading = ref(false)
const detailEquipmentId = ref<string | null>(null)
const showDetailSheet = ref(false)

function handleEquipmentCardClick(id: string) {
  detailEquipmentId.value = id
  showDetailSheet.value = true
}

const branchIdForAuth = computed(
  () => branch.value?.id ?? (route.params.id as string),
)

const canManage = computed(() =>
  authStore.canLeadBranch(branchIdForAuth.value),
)

/** Şube silme API yalnız süper admin */
const canDeleteBranch = computed(() => authStore.isSuperAdmin)

const hasPendingRequest = computed(() => {
  return userMembership.value?.status === 'pending'
})

const hasRejectedMembership = computed(() => {
  return userMembership.value?.status === 'rejected'
})

const canJoin = computed(() => {
  return !userMembership.value && authStore.isAuthenticated
})

const isBranchMember = computed(() => userMembership.value?.status === 'approved')

const canManageMembers = computed(() =>
  authStore.canLeadBranch(branchIdForAuth.value),
)

const canCreateNet = computed(() => {
  if (authStore.canLeadBranch(branchIdForAuth.value)) return true
  if (!userMembership.value || userMembership.value.status !== 'approved') return false
  return userMembership.value?.role === 'member' || 
         userMembership.value?.role === 'admin' || 
         userMembership.value?.role === 'president' ||
         userMembership.value?.role === 'volunteer'
})

const myOperatorId = computed(() => authStore.user?.operator?.id ?? null)

const canRemoveMember = (member: BranchMember) => {
  if (!canManageMembers.value) return false
  if (member.operator?.user?.globalRole === 'super_admin') return false
  if (branch.value?.isHeadquarters) return false
  if (member.operatorId === myOperatorId.value) return false
  return true
}

const canChangeRole = (member: BranchMember) => {
  if (!canManageMembers.value) return false
  if (member.operator?.user?.globalRole === 'super_admin') return false
  if (member.operatorId === myOperatorId.value) return false
  return true
}

const branchCallSignsSorted = computed(() => {
  if (!branch.value?.callSigns?.length) return []
  const list = [...branch.value.callSigns]
  return list.sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0))
})

const renderMarkdown = (content: string) => {
  if (!content) return ''
  return content
    .replace(/^### (.+)$/gm, '<h4 class="text-sm font-medium text-muted-foreground mt-3 mb-1">$1</h4>')
    .replace(/^## (.+)$/gm, '<h3 class="text-base font-semibold text-foreground mt-4 mb-1">$1</h3>')
    // One level down: the page already has its h1.
    .replace(/^# (.+)$/gm, '<h2 class="text-lg font-bold mt-4 mb-2">$1</h2>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code class="bg-muted px-1 py-0.5 rounded-md text-xs">$1</code>')
    .replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" target="_blank" rel="noopener" class="text-primary underline">$1</a>')
    .replace(/^- (.+)$/gm, '<li class="ml-4 leading-relaxed">$1</li>')
    .replace(/(<li.*<\/li>\n?)+/g, '<ul class="list-disc my-1 space-y-0">$&</ul>')
    .replace(/^\d+\. (.+)$/gm, '<li class="ml-4 leading-relaxed">$1</li>')
    .replace(/\n\n/g, '</p><p class="mt-2">')
    .replace(/\n/g, ' ')
}

const fetchBranch = async () => {
  try {
    const data = await api.get<Branch>(`/branches/${route.params.id}`)
    branch.value = data
    loadState.value = 'ready'
    await fetchCommunityStats()
  } catch (error) {
    loadState.value = loadFailureState(error)
  }
}

const communityPeriod = ref<'all' | '7d' | '30d'>('all')

const fetchCommunityStats = async () => {
  const branchId = route.params.id as string
  if (!branchId) return
  try {
    isLoadingCommunity.value = true
    communityStats.value = await api.get(
      `/insights/community?branchId=${branchId}&period=${communityPeriod.value}`
    )
  } catch {
    communityStats.value = null
  } finally {
    isLoadingCommunity.value = false
  }
}

watch(communityPeriod, () => {
  fetchCommunityStats()
})

const fetchMembers = async (append = false) => {
  if (!route.params.id) return
  if (!userMembership.value || userMembership.value.status !== 'approved') return
  const token = append ? membersListGuard.beginAppend() : membersListGuard.beginReplace()
  loadMoreMembersFailed.value = false
  if (append) {
    isLoadingMoreMembers.value = true
  } else {
    isLoadingMembers.value = true
    membersFailed.value = false
  }

  try {
    const params = new URLSearchParams()
    params.set('pageNumber', String(membersPage.value))
    params.set('pageSize', String(membersPageSize))
    if (membersSearch.value) params.set('search', membersSearch.value)
    if (membersRoleFilter.value !== 'all') params.set('role', membersRoleFilter.value)

    const response = await api.get<{ data: BranchMember[]; total: number }>(`/branches/${route.params.id}/members?${params.toString()}`)

    if (!membersListGuard.isCurrent(token)) {
      return
    }

    if (append) {
      members.value = [...members.value, ...response.data]
    } else {
      members.value = response.data
    }

    membersTotal.value = response.total
    hasMoreMembers.value = members.value.length < response.total
  } catch {
    if (!membersListGuard.isCurrent(token)) {
      return
    }
    if (append) {
      membersPage.value-- // retry asks for the same page
      loadMoreMembersFailed.value = true
      return
    }
    members.value = []
    membersFailed.value = true
  } finally {
    if (membersListGuard.isCurrent(token)) {
      isLoadingMembers.value = false
      isLoadingMoreMembers.value = false
    }
  }
}

const loadMoreMembers = () => {
  membersPage.value++
  fetchMembers(true)
}

const checkMembership = async () => {
  if (!route.params.id || !authStore.isAuthenticated) return
  try {
    const memberships = await api.get<any[]>('/users/me/memberships')
    userMembership.value = memberships.find(m => m.branchId === route.params.id) || null
  } catch (error) {
    console.error('Failed to check membership:', error)
  }
}

const joinBranch = async () => {
  if (!route.params.id || isJoining.value) return
  isJoining.value = true
  try {
    await api.post(`/branches/${route.params.id}/members`)
    toast.success(t('memberships.requestSent'))
    await checkMembership()
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    isJoining.value = false
  }
}

const updateMemberRole = async (membershipId: string, role: string) => {
  if (!route.params.id) return
  updatingRoleMembershipId.value = membershipId
  try {
    await api.patch(`/branches/${route.params.id}/members/${membershipId}/role`, { role })
    toast.success(t('admin.roleUpdated'))
    await fetchMembers()
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    updatingRoleMembershipId.value = null
  }
}

const openRemoveMemberDialog = (member: BranchMember) => {
  memberToRemove.value = member
  showRemoveMemberDialog.value = true
}

const confirmRemoveMember = async () => {
  if (!memberToRemove.value || !route.params.id || isRemovingMember.value) return
  isRemovingMember.value = true
  try {
    await api.delete(`/branches/${route.params.id}/members/${memberToRemove.value.operatorId}`)
    toast.success(t('branches.memberRemoved'))
    showRemoveMemberDialog.value = false
    memberToRemove.value = null
    await fetchMembers()
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    isRemovingMember.value = false
  }
}

const memberCallSign = (m: BranchMember) => {
  const op = m.operator
  if (!op?.callSign) return op?.fullName || m.operator?.user?.fullName || '-'
  return formatCallSign({
    callSign: op.callSign ?? '',
    prefix: op.prefix,
    suffix: op.suffix
  })
}

const removeMemberDescription = computed(() => {
  const question = t('branches.removeMemberConfirmDescription')
  return memberToRemove.value ? `${question}\n\n${memberCallSign(memberToRemove.value)}` : question
})

function branchMemberCardUser(m: BranchMember): MemberCardUserPayload {
  const op = m.operator
  if (!op) {
    return {
      id: '',
      fullName: undefined,
      picture: undefined,
      globalRole: undefined,
      operator: undefined,
    }
  }
  const u = op.user
  return {
    id: u?.id ?? '',
    fullName: u?.fullName || op.fullName,
    picture: u?.picture,
    globalRole: u?.globalRole,
    operator: {
      id: op.id,
      callSign: op.callSign,
      prefix: op.prefix,
      suffix: op.suffix,
    },
  }
}

interface MemberCardUserPayload {
  id: string
  fullName?: string
  picture?: string
  globalRole?: string
  operator?: {
    id: string
    callSign?: string
    prefix?: string
    suffix?: string
  }
}

const fetchChannels = async (append = false) => {
  if (!route.params.id) return
  const token = append ? branchChannelsListGuard.beginAppend() : branchChannelsListGuard.beginReplace()
  if (append) {
    isLoadingMoreChannels.value = true
  } else {
    isLoadingChannels.value = true
    channelsFailed.value = false
  }

  try {
    const params = new URLSearchParams()
    params.set('pageNumber', String(channelPage.value))
    params.set('pageSize', String(channelPageSize))
    if (canManage.value) params.set('includeInactive', 'true')
    if (channelSearch.value) params.set('search', channelSearch.value)
    if (channelTypeFilter.value !== 'all') params.set('type', channelTypeFilter.value)

    const response = await api.get<{ data: CommunicationChannel[]; total: number }>(`/branches/${route.params.id}/communication-channel?${params.toString()}`)

    if (!branchChannelsListGuard.isCurrent(token)) {
      return
    }

    if (append) {
      channels.value = [...channels.value, ...response.data]
    } else {
      channels.value = response.data
    }

    channelsTotal.value = response.total
    hasMoreChannels.value = channels.value.length < response.total
  } catch (error) {
    if (!branchChannelsListGuard.isCurrent(token)) {
      return
    }
    if (append) toast.error(translateError((error as ApiError).message))
    else {
      channels.value = []
      channelsFailed.value = true
    }
  } finally {
    if (branchChannelsListGuard.isCurrent(token)) {
      isLoadingChannels.value = false
      isLoadingMoreChannels.value = false
    }
  }
}

const loadMoreChannels = () => {
  channelPage.value++
  fetchChannels(true)
}

const handleChannelCreated = async () => {
  await fetchChannels()
}

const handleChannelUpdated = async () => {
  await fetchChannels()
}

const openEditChannel = (channel: CommunicationChannel) => {
  selectedChannel.value = channel
  isEditChannelSheetOpen.value = true
}

const activeNetsCount = ref(0)
const isLoadingActiveNets = ref(false)

const openDeleteChannelDialog = async (channel: CommunicationChannel) => {
  selectedChannel.value = channel
  showDeleteChannelDialog.value = true
  
  // Check for active nets using this channels
  isLoadingActiveNets.value = true
  try {
    const response = await api.get<{ count: number }>(`/communication-channel/${channel.id}/active-nets`)
    activeNetsCount.value = response.count || 0
  } catch (error) {
    console.error('Failed to check active nets:', error)
    activeNetsCount.value = 0
  } finally {
    isLoadingActiveNets.value = false
  }
}

const deleteChannel = async () => {
  if (!selectedChannel.value || isDeletingChannel.value) return

  if (activeNetsCount.value > 0) {
    toast.error(t('communicationChannels.cannotDeleteWithActiveNets', { count: activeNetsCount.value }))
    return
  }

  isDeletingChannel.value = true
  try {
    await api.delete(`/communication-channel/${selectedChannel.value.id}`)
    await fetchChannels()
    toast.success(t('communicationChannels.deleteSuccess'))
    showDeleteChannelDialog.value = false
    activeNetsCount.value = 0
  } catch (error) {
    const err = error as ApiError
    toast.error(translateError(err.message))
  } finally {
    isDeletingChannel.value = false
  }
}

const showDeactivateChannelDialog = ref(false)
const isDeactivatingChannel = ref(false)

const openDeactivateChannelDialog = async (channel: CommunicationChannel) => {
  selectedChannel.value = channel
  showDeactivateChannelDialog.value = true
  
  // Check for active nets using this channels
  isLoadingActiveNets.value = true
  try {
    const response = await api.get<{ count: number }>(`/communication-channel/${channel.id}/active-nets`)
    activeNetsCount.value = response.count || 0
  } catch (error) {
    console.error('Failed to check active nets:', error)
    activeNetsCount.value = 0
  } finally {
    isLoadingActiveNets.value = false
  }
}

const confirmDeactivateChannel = async () => {
  if (!selectedChannel.value || isDeactivatingChannel.value) return

  isDeactivatingChannel.value = true
  try {
    await api.patch(`/communication-channel/${selectedChannel.value.id}`, {
      isActive: false
    })
    await fetchChannels()
    toast.success(t('communicationChannels.deactivated'))
    showDeactivateChannelDialog.value = false
    activeNetsCount.value = 0
  } catch (error) {
    const err = error as ApiError
    toast.error(translateError(err.message))
  } finally {
    isDeactivatingChannel.value = false
  }
}

const toggleChannelStatus = async (channel: CommunicationChannel) => {
  if (channel.isActive) {
    // For deactivation, show dialog with warning if active nets exist
    await openDeactivateChannelDialog(channel)
  } else {
    // For activation, proceed directly
    try {
      await api.patch(`/communication-channel/${channel.id}`, {
        isActive: true
      })
      await fetchChannels()
      toast.success(t('communicationChannels.activated'))
    } catch (error) {
      const err = error as ApiError
      toast.error(translateError(err.message))
    }
  }
}

const openTutorial = (channel: CommunicationChannel) => {
  const plain = JSON.parse(JSON.stringify(toRaw(channel))) as Record<string, unknown>
  tutorialContent.value = buildTutorialContent(plain, t)
  tutorialTitle.value = formatCommunicationChannelLabel({ communicationChannel: channel })
  showTutorialDialog.value = true
}

const openEdit = () => {
  isEditSheetOpen.value = true
}

const handleBranchUpdated = async () => {
  await fetchBranch()
}

const openDeleteDialog = () => {
  deleteBranchNameConfirm.value = ''
  showDeleteDialog.value = true
}

const headerActions = computed<ActionMenuItem[]>(() => {
  const b = branch.value
  if (!b?.isActive) return []
  const items: ActionMenuItem[] = []
  if (canJoin.value) {
    items.push({ key: 'join', label: t('branches.joinBranch'), icon: Users, loading: isJoining.value, onSelect: joinBranch })
  }
  if (canManage.value) {
    items.push({ key: 'edit', label: t('branches.edit'), icon: Edit, onSelect: openEdit })
  }
  if (canDeleteBranch.value && !b.isHeadquarters) {
    items.push({ key: 'delete', label: t('common.delete'), icon: Trash2, destructive: true, onSelect: openDeleteDialog })
  }
  return items
})

const deleteBranch = async () => {
  if (!branch.value || isDeleting.value) return
  if (deleteBranchNameConfirm.value.trim() !== branch.value.name.trim()) return

  isDeleting.value = true
  try {
    await api.delete(`/branches/${branch.value.id}`, {
      branchName: deleteBranchNameConfirm.value.trim()
    })
    showDeleteDialog.value = false
    toast.success(t('branches.deleteSuccess'))
    router.push('/branches')
  } catch (error) {
    const err = error as ApiError
    toast.error(translateError(err.message))
  } finally {
    isDeleting.value = false
  }
}

let membersSearchTimeout: ReturnType<typeof setTimeout> | null = null
let channelSearchTimeout: ReturnType<typeof setTimeout> | null = null

const handleMembersSearchChange = () => {
  if (membersSearchTimeout) clearTimeout(membersSearchTimeout)
  membersSearchTimeout = setTimeout(() => {
    membersPage.value = 1
    fetchMembers()
  }, 300)
}

const handleMembersFilterChange = () => {
  membersPage.value = 1
  fetchMembers()
}

const handleChannelSearchChange = () => {
  if (channelSearchTimeout) clearTimeout(channelSearchTimeout)
  channelSearchTimeout = setTimeout(() => {
    channelPage.value = 1
    fetchChannels()
  }, 300)
}

const handleChannelFilterChange = () => {
  channelPage.value = 1
  fetchChannels()
}

const fetchCertificateTemplates = async () => {
  if (!route.params.id) return
  isLoadingCertificateTemplates.value = true
  templatesFailed.value = false
  try {
    certificateTemplates.value = await api.get<CertificateTemplate[]>(
      `/branches/${route.params.id}/certificate-templates`
    )
  } catch {
    certificateTemplates.value = []
    templatesFailed.value = true
  } finally {
    isLoadingCertificateTemplates.value = false
  }
}

const handleCertificateTemplateCreated = async () => {
  await fetchCertificateTemplates()
}

const handleCertificateTemplateUpdated = async () => {
  await fetchCertificateTemplates()
}

const openEditCertificateTemplate = (template: CertificateTemplate) => {
  selectedCertificateTemplate.value = template
  isEditCertificateTemplateSheetOpen.value = true
}

const openDeleteCertificateTemplateDialog = async (template: CertificateTemplate) => {
  selectedCertificateTemplate.value = template
  showDeleteCertificateTemplateDialog.value = true
  try {
    netsUsingCertificateTemplate.value = await api.get<{ id: string; name: string }[]>(
      `/branches/${route.params.id}/certificate-templates/${template.id}/nets-using`
    )
  } catch {
    netsUsingCertificateTemplate.value = []
  }
  try {
    contestsUsingCertificateTemplate.value = await api.get<{ id: string; name: string }[]>(
      `/branches/${route.params.id}/certificate-templates/${template.id}/contests-using`
    )
  } catch {
    contestsUsingCertificateTemplate.value = []
  }
}

const deleteCertificateTemplateDescription = computed(() => {
  const lines = [t('certificates.deleteConfirmDescription')]
  if (netsUsingCertificateTemplate.value.length > 0) {
    lines.push(t('certificates.templateInUseDescription', { count: netsUsingCertificateTemplate.value.length }))
  }
  if (contestsUsingCertificateTemplate.value.length > 0) {
    lines.push(t('certificates.templateInUseByContestsDescription', { count: contestsUsingCertificateTemplate.value.length }))
  }
  return lines.join('\n\n')
})

const deleteCertificateTemplate = async () => {
  if (!selectedCertificateTemplate.value || isDeletingCertificateTemplate.value || !route.params.id) return
  isDeletingCertificateTemplate.value = true
  try {
    await api.delete(
      `/branches/${route.params.id}/certificate-templates/${selectedCertificateTemplate.value.id}?force=true`
    )
    toast.success(t('certificates.deleteSuccess'))
    showDeleteCertificateTemplateDialog.value = false
    selectedCertificateTemplate.value = null
    netsUsingCertificateTemplate.value = []
    contestsUsingCertificateTemplate.value = []
    await fetchCertificateTemplates()
  } catch (e) {
    const err = e as ApiError
    toast.error(translateError(err.message))
  } finally {
    isDeletingCertificateTemplate.value = false
  }
}

const fetchNets = async (append = false) => {
  if (!route.params.id) return
  const token = append ? branchNetsListGuard.beginAppend() : branchNetsListGuard.beginReplace()
  if (!append) {
    netsPage.value = 1
    isLoadingNets.value = true
    netsFailed.value = false
  } else {
    isLoadingMoreNets.value = true
  }

  try {
    const offset = append ? (netsPage.value - 1) * netsPageSize : 0
    const params = new URLSearchParams()
    params.set('limit', String(netsPageSize))
    params.set('offset', String(offset))
    if (netsSearch.value?.trim()) params.set('search', netsSearch.value.trim())
    if (netsStatusFilter.value !== 'all') params.set('status', netsStatusFilter.value)

    const response = await api.get<any[] | { data: any[]; total: number; limit: number; offset: number }>(`/branches/${route.params.id}/nets?${params.toString()}`)

    if (!branchNetsListGuard.isCurrent(token)) {
      return
    }

    const isPaginated = typeof response === 'object' && response !== null && 'data' in response
    const data = isPaginated ? (response as { data: any[] }).data : (Array.isArray(response) ? response : [])
    const total = isPaginated ? (response as { total: number }).total : (Array.isArray(response) ? response.length : 0)

    if (append) {
      nets.value = [...nets.value, ...data]
    } else {
      nets.value = data
    }

    netsTotal.value = total
    hasMoreNets.value = nets.value.length < total
  } catch (error) {
    if (!branchNetsListGuard.isCurrent(token)) {
      return
    }
    if (append) {
      toast.error(translateError((error as ApiError).message))
      return
    }
    nets.value = []
    hasMoreNets.value = false
    netsTotal.value = 0
    netsFailed.value = true
  } finally {
    if (branchNetsListGuard.isCurrent(token)) {
      isLoadingNets.value = false
      isLoadingMoreNets.value = false
    }
  }
}

const loadMoreNets = () => {
  netsPage.value += 1
  fetchNets(true)
}

const handleNetCreated = async () => {
  await fetchNets()
  await fetchSchedulers()
}

/** Branch-scoped filter shared by the active list and the past/paused section. */
const schedulerBranchQuery = computed(() => `branchId=${route.params.id}`)

const fetchSchedulers = async (append = false) => {
  if (!route.params.id || !canCreateNet.value) return
  const token = append ? branchSchedulersListGuard.beginAppend() : branchSchedulersListGuard.beginReplace()
  loadMoreSchedulersFailed.value = false
  if (append) {
    isLoadingMoreSchedulers.value = true
  } else {
    isLoadingSchedulers.value = true
    schedulersFailed.value = false
  }
  try {
    const offset = append ? schedulers.value.length : 0
    const res = await api.get<{ data: any[]; total: number }>(
      `/net-schedulers?${schedulerBranchQuery.value}&status=active&limit=${SCHEDULER_PAGE_SIZE}&offset=${offset}`,
    )
    if (!branchSchedulersListGuard.isCurrent(token)) {
      return
    }
    schedulers.value = append ? [...schedulers.value, ...res.data] : res.data
    schedulersTotal.value = res.total
    hasMoreSchedulers.value = schedulers.value.length < res.total
  } catch {
    if (!branchSchedulersListGuard.isCurrent(token)) {
      return
    }
    if (append) {
      loadMoreSchedulersFailed.value = true
      return
    }
    schedulers.value = []
    schedulersTotal.value = 0
    hasMoreSchedulers.value = false
    schedulersFailed.value = true
  } finally {
    if (branchSchedulersListGuard.isCurrent(token)) {
      isLoadingSchedulers.value = false
      isLoadingMoreSchedulers.value = false
    }
  }
}

const loadMoreSchedulers = () => fetchSchedulers(true)

const openEditScheduler = (id: string) => {
  selectedSchedulerId.value = id
  isEditSchedulerSheetOpen.value = true
}

const handleSchedulerUpdated = () => {
  fetchSchedulers()
  schedulerRefreshKey.value += 1
}

const getNetStatus = (net: any): 'active' | 'pending' | 'completed' | 'cancelled' => {
  if (net.endedAt && !net.startedAt) return 'cancelled'
  if (net.endedAt) return 'completed'
  if (net.startedAt) return 'active'
  return 'pending'
}

const branchId = computed(() => route.params.id as string)
const branchChannelFilterKey = computed(() => `branch-detail-channels-${branchId.value}`)
const branchMembersFilterKey = computed(() => `branch-detail-members-${branchId.value}`)
const branchNetsFilterKey = computed(() => `branch-detail-nets-${branchId.value}`)
usePersistedFilters(branchChannelFilterKey, { channelSearch, channelTypeFilter })
usePersistedFilters(branchMembersFilterKey, { membersSearch, membersRoleFilter })
usePersistedFilters(branchNetsFilterKey, { netsSearch, netsStatusFilter })

let netsSearchTimeout: ReturnType<typeof setTimeout> | null = null
const handleNetsSearchChange = () => {
  if (netsSearchTimeout) clearTimeout(netsSearchTimeout)
  netsSearchTimeout = setTimeout(() => fetchNets(), 300)
}
const handleNetsFilterChange = () => fetchNets()

function buildCategoryPath(category: any): string {
  if (!category) return ''
  const parts: string[] = []
  let current = category
  while (current) {
    parts.unshift(current.name)
    current = current.parent
  }
  return parts.join(' > ')
}

const fetchBranchEquipment = async () => {
  branchEquipmentLoading.value = true
  equipmentFailed.value = false
  try {
    const response = await api.get<{ data: any[]; total: number }>(
      `/equipment/branch/${route.params.id}?pageSize=6`
    )
    branchEquipment.value = response.data
    branchEquipmentTotal.value = response.total
  } catch {
    branchEquipment.value = []
    branchEquipmentTotal.value = 0
    equipmentFailed.value = true
  } finally {
    branchEquipmentLoading.value = false
  }
}

watch(membersSearch, handleMembersSearchChange)
watch(membersRoleFilter, handleMembersFilterChange)
watch(channelSearch, handleChannelSearchChange)
watch(channelTypeFilter, handleChannelFilterChange)
watch(netsSearch, handleNetsSearchChange)
watch(netsStatusFilter, handleNetsFilterChange)

watch(
  userMembership,
  (m) => {
    if (m?.status === 'approved') {
      fetchMembers()
    } else {
      isLoadingMembers.value = false
      members.value = []
    }
  },
  { immediate: true }
)

watch(
  canCreateNet,
  (ok) => {
    if (ok && route.params.id) fetchSchedulers()
  },
  { immediate: true }
)

function loadPage() {
  loadState.value = 'loading'
  fetchBranch()
  checkMembership()
  fetchChannels()
  fetchCertificateTemplates()
  fetchNets()
  fetchBranchEquipment()
}

const channelFilters = computed(() => [
  ...filterChip('channelType', channelTypeFilter, 'all', (v) => t(`communicationChannels.${v}`)),
])
const memberFilters = computed(() => [
  ...filterChip('memberRole', membersRoleFilter, 'all', (v) => t(`roles.${v}`)),
])
const netFilters = computed(() => [
  ...filterChip('netStatus', netsStatusFilter, 'all', (v) => t(`nets.filter${v.charAt(0).toUpperCase()}${v.slice(1)}`)),
])

onMounted(loadPage)
</script>

<template>
  <AppLayout
    :title="branch?.name"
    :breadcrumb-label="branch?.name"
  >
    <template #actions>
      <ActionMenu v-if="branch && headerActions.length" :actions="headerActions" :visible="2" />
    </template>

    <div v-if="loadState === 'loading'" class="space-y-6">
      <div class="flex flex-col sm:flex-row gap-6">
        <Skeleton class="size-24 rounded-lg shrink-0 self-center sm:self-start" />
        <div class="flex-1 space-y-3">
          <Skeleton class="h-7 w-32 mx-auto sm:mx-0" />
          <Skeleton class="h-5 w-48 mx-auto sm:mx-0" />
        </div>
      </div>
      <DetailPageSkeleton :sections="2" />
    </div>

    <EmptyState v-else-if="loadState === 'notFound'" :message="t('error.notFound')">
      <template #action>
        <Button as-child variant="outline" size="sm">
          <RouterLink to="/branches">{{ t('common.backToList') }}</RouterLink>
        </Button>
      </template>
    </EmptyState>

    <EmptyState v-else-if="loadState === 'error' || !branch" variant="error" @retry="loadPage" />

    <div v-else class="space-y-6">
      <div class="flex flex-col sm:flex-row gap-4 sm:gap-6">
        <div class="flex justify-center sm:justify-start shrink-0">
          <div class="size-24 rounded-lg border bg-muted/30 flex items-center justify-center overflow-hidden">
            <img src="/logo-s.svg" alt="" class="size-14 object-contain" />
          </div>
        </div>
        <div class="flex-1 min-w-0 space-y-3">
          <div class="flex items-start justify-between gap-4">
            <div class="min-w-0">
              <div v-if="!branch.isHeadquarters && branchCallSignsSorted.length > 0" class="flex flex-wrap items-center gap-2 mb-1">
                <span
                  v-for="cs in branchCallSignsSorted"
                  :key="cs.id"
                  class="font-mono text-sm"
                  :class="cs.isDefault ? 'font-bold' : 'font-normal text-muted-foreground'"
                >
                  {{ cs.callSign }}
                </span>
              </div>
              <p class="text-2xl font-bold">{{ branch.name }}</p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <StatusBadge v-if="hasPendingRequest" :tone="MEMBERSHIP_STATUS_TONE.pending" class="whitespace-nowrap">{{ t('memberships.pending') }}</StatusBadge>
            </div>
          </div>
          <div v-if="branch.address || branch.phone || branch.email" class="flex flex-col gap-y-1.5 text-sm text-muted-foreground">
            <span v-if="branch.address" class="flex items-center gap-2">
              <MapPin class="size-4 shrink-0" />
              {{ branch.address }}
            </span>
            <span v-if="branch.phone" class="flex items-center gap-2">
              <Phone class="size-4 shrink-0" />
              {{ branch.phone }}
            </span>
            <span v-if="branch.email" class="flex items-center gap-2">
              <Mail class="size-4 shrink-0" />
              {{ branch.email }}
            </span>
          </div>
          <div v-if="hasRejectedMembership" class="flex flex-col gap-1">
            <StatusBadge :tone="MEMBERSHIP_STATUS_TONE.rejected">{{ t('memberships.rejected') }}</StatusBadge>
            <p v-if="userMembership?.rejectionReason" class="text-xs text-muted-foreground max-w-md">
              {{ t('memberships.rejectedReasonDescription') }} {{ userMembership.rejectionReason }}
            </p>
          </div>
          <span v-if="!branch.isActive" class="text-xs font-medium text-destructive-strong">
            {{ t('branches.deleted') }}
          </span>
        </div>
      </div>

      <Separator class="my-8" />

      <CommunityModule
        v-model:period="communityPeriod"
        :stats="communityStats"
        :branch-name="branch?.name ?? null"
        :is-loading="isLoadingCommunity"
        :show-global-section="false"
        :show-monthly-stats="false"
        :show-totals="false"
        show-period-filter
      />

      <div class="my-6">
        <NetsAttendeesTrendWidget :branch-id="route.params.id as string" />
      </div>

      <Separator class="my-8" />

      <template v-if="!branch?.isHeadquarters">
        <section>
          <SectionHeader :icon="Package" :title="t('inventory.title')">
            <template #actions>
              <Button as-child variant="outline" size="sm">
                <router-link :to="`/branches/${route.params.id}/inventory`">
                  {{ t('inventory.viewInventory') }}
                  <ChevronRight class="size-4" />
                </router-link>
              </Button>
            </template>
          </SectionHeader>

          <div v-if="branchEquipmentLoading" class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
            <EquipmentCardSkeleton v-for="i in 3" :key="i" />
          </div>

          <EmptyState v-else-if="equipmentFailed" variant="error" @retry="fetchBranchEquipment" />

          <EmptyState v-else-if="branchEquipmentTotal === 0" :icon="Package" :message="t('inventory.noEquipmentYet')" />

          <template v-else>
            <div class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
              <EquipmentCard
                v-for="eq in branchEquipment"
                :key="eq.id"
                :id="eq.id"
                :label="eq.label"
                :category-name="eq.category?.name"
                :category-path="buildCategoryPath(eq.category)"
                :status-name="eq.status?.name"
                :status-color="eq.status?.color"
                :is-visible="eq.isVisible"
                :properties="eq.propertyValues?.map((pv: any) => ({ name: pv.propertyDefinition?.name, value: pv.value, type: pv.propertyDefinition?.type }))"
                :thumbnail-path="eq.photos?.[0]?.filePath"
                @click="handleEquipmentCardClick"
              />
            </div>

            <div v-if="branchEquipmentTotal > 6" class="mt-4">
              <router-link :to="`/branches/${route.params.id}/inventory`" class="text-sm text-primary hover:underline flex items-center gap-1">
                {{ t('inventory.viewAll') }} ({{ branchEquipmentTotal }})
                <ChevronRight class="size-4" />
              </router-link>
            </div>
          </template>
        </section>

        <Separator class="my-8" />
      </template>

      <section>
        <SectionHeader :icon="TowerControl" :title="t('communicationChannels.title')" />
        <FilterBar :filters="channelFilters">
          <template #search>
              <SearchInput
                v-model="channelSearch"
                :placeholder="t('communicationChannels.searchPlaceholder')"
              />
          </template>
            <Select v-model="channelTypeFilter">
              <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{{ t('communicationChannels.typeAll') }}</SelectItem>
                  <SelectItem value="vhf_uhf_repeater">{{ t('communicationChannels.vhf_uhf_repeater') }}</SelectItem>
                  <SelectItem value="echolink">{{ t('communicationChannels.echolink') }}</SelectItem>
                  <SelectItem value="aprs">{{ t('communicationChannels.aprs') }}</SelectItem>
                </SelectContent>
              </Select>
          <template #actions>
            <Button
              v-if="canManage && branch.isActive"
              variant="outline"
              size="sm"
              @click="isCreateChannelSheetOpen = true"
            >
              <Plus class="size-4" />
              {{ t('communicationChannels.create') }}
            </Button>
          </template>
        </FilterBar>
        <div v-if="isLoadingChannels" class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
          <CommunicationChannelCardSkeleton v-for="i in 6" :key="i" class="h-full" />
        </div>
        <EmptyState v-else-if="channelsFailed" variant="error" @retry="fetchChannels()" />
        <EmptyState v-else-if="channels.length === 0" :icon="TowerControl" :message="t('communicationChannels.noInfrastructure')" />
        <div v-else class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3 items-stretch">
          <div v-for="ch in channels" :key="ch.id" class="flex">
            <CommunicationChannelCard
              :channel="ch"
              :can-manage="canManage"
              :branch-name="branch?.name"
              :branch-city="branch?.city"
              @edit="openEditChannel"
              @delete="openDeleteChannelDialog"
              @toggle-status="(ch) => ch.isActive ? openDeactivateChannelDialog(ch) : toggleChannelStatus(ch)"
              @open-tutorial="openTutorial"
            />
          </div>
        </div>
        <div v-if="!isLoadingChannels" class="flex flex-wrap items-center justify-between gap-2 pt-4">
          <p v-if="channelsTotal > 0 || channels.length > 0" class="text-sm text-muted-foreground order-2 lg:order-1">
            {{ channels.length }}/{{ channelsTotal }} {{ t('communicationChannels.nameEntity') }}
          </p>
          <div v-if="hasMoreChannels" class="order-1 lg:order-2 w-full lg:w-auto">
            <LoadMoreButton :loading="isLoadingMoreChannels" @load-more="loadMoreChannels" />
          </div>
        </div>
      </section>

      <Separator class="my-8" />

      <template v-if="isBranchMember">
        <section>
          <SectionHeader :icon="Users" :title="t('branches.members')" />
          <FilterBar :filters="memberFilters">
            <template #search>
                <SearchInput
                  v-model="membersSearch"
                  :placeholder="t('operators.searchPlaceholder')"
                />
            </template>
            <Select v-model="membersRoleFilter">
              <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{{ t('operators.roleAll') }}</SelectItem>
                    <SelectItem value="president">{{ t('roles.president') }}</SelectItem>
                    <SelectItem value="admin">{{ t('roles.admin') }}</SelectItem>
                    <SelectItem value="member">{{ t('roles.member') }}</SelectItem>
                    <SelectItem value="volunteer">{{ t('roles.volunteer') }}</SelectItem>
                  </SelectContent>
                </Select>
            <template #actions>
              <Button
                v-if="canManageMembers && !branch.isHeadquarters"
                variant="outline"
                size="sm"
                @click="showAddMemberSheet = true"
              >
                <Plus class="size-4" />
                {{ t('branches.addMember') }}
              </Button>
            </template>
          </FilterBar>

          <div v-if="isLoadingMembers" class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
            <Skeleton v-for="i in 6" :key="i" class="h-20 rounded-lg" />
          </div>
          <EmptyState v-else-if="membersFailed" variant="error" @retry="fetchMembers()" />
          <EmptyState v-else-if="members.length === 0" :icon="Users" :message="t('branches.noMembers')" />
          <div v-else class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
            <MemberCard
              v-for="m in members"
              :key="m.id"
              :id="m.id"
              :user-id="m.operator?.user?.id ?? ''"
              :operator-id="m.operatorId"
              :role="m.role"
              :user="branchMemberCardUser(m)"
              :can-manage="canManageMembers"
              :can-change-role="canChangeRole(m)"
              :can-remove="canRemoveMember(m)"
              @role-change="updateMemberRole"
              @remove="openRemoveMemberDialog(m)"
            />
          </div>

          <div v-if="!isLoadingMembers" class="flex flex-wrap items-center justify-between gap-2 pt-4">
            <p v-if="membersTotal > 0 || members.length > 0" class="text-sm text-muted-foreground order-2 lg:order-1">
              {{ members.length }}/{{ membersTotal }} {{ t('branches.members') }}
            </p>
            <div v-if="hasMoreMembers" class="order-1 lg:order-2 w-full lg:w-auto">
              <LoadMoreButton :loading="isLoadingMoreMembers" :failed="loadMoreMembersFailed" @load-more="loadMoreMembers" />
            </div>
          </div>
        </section>
      </template>

      <Separator class="my-8" />

      <section>
        <SectionHeader :icon="Award" :title="t('certificates.title')" />
        <div class="flex flex-wrap items-center justify-end gap-2 mb-4">
          <Button
            v-if="canManage && branch.isActive"
            variant="outline"
            size="sm"
            @click="isCreateCertificateTemplateSheetOpen = true"
          >
            <Plus class="size-4" />
            {{ t('certificates.create') }}
          </Button>
        </div>
        <div v-if="isLoadingCertificateTemplates" class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
          <Skeleton v-for="i in 6" :key="i" class="h-48 rounded-lg" />
        </div>
        <EmptyState v-else-if="templatesFailed" variant="error" @retry="fetchCertificateTemplates" />
        <EmptyState v-else-if="certificateTemplates.length === 0" :icon="Award" :message="t('certificates.noTemplates')" />
        <div v-else class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
          <CertificateTemplateCard
            v-for="tpl in certificateTemplates"
            :key="tpl.id"
            :template="tpl"
            :can-manage="canManage"
            @edit="openEditCertificateTemplate"
            @delete="openDeleteCertificateTemplateDialog"
          />
        </div>
      </section>

      <template v-if="canCreateNet">
        <Separator class="my-8" />

        <section aria-labelledby="branch-schedulers-heading">
          <div class="mb-4">
            <SectionHeader heading-id="branch-schedulers-heading" :icon="CalendarRange" :title="t('scheduler.title')" class="mb-1" />
            <p class="text-xs text-muted-foreground">{{ t('scheduler.sectionSubtitle') }}</p>
          </div>
          <div v-if="isLoadingSchedulers" class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
            <Skeleton v-for="i in 3" :key="i" class="h-32 rounded-lg" />
          </div>
          <EmptyState v-else-if="schedulersFailed" variant="error" @retry="fetchSchedulers()" />
          <EmptyState v-else-if="schedulers.length === 0" :message="t('common.noResults')" />
          <div v-else class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
            <SchedulerCard
              v-for="s in schedulers"
              :key="s.id"
              :scheduler="s"
              :show-edit-button="canCreateNet"
              @edit="openEditScheduler"
              @updated="handleSchedulerUpdated"
            />
          </div>
          <div v-if="!isLoadingSchedulers" class="flex flex-wrap items-center justify-between gap-2 pt-4 pb-4">
            <p v-if="schedulersTotal > 0 || schedulers.length > 0" class="text-sm text-muted-foreground order-2 lg:order-1">
              {{ schedulers.length }}/{{ schedulersTotal }} {{ t('scheduler.name') }}
            </p>
            <div v-if="hasMoreSchedulers" class="order-1 lg:order-2 w-full lg:w-auto">
              <LoadMoreButton :loading="isLoadingMoreSchedulers" :failed="loadMoreSchedulersFailed" @load-more="loadMoreSchedulers" />
            </div>
          </div>
          <PastSchedulersSection
            :query="schedulerBranchQuery"
            :refresh-key="schedulerRefreshKey"
            :show-edit-button="canCreateNet"
            @edit="openEditScheduler"
            @updated="handleSchedulerUpdated"
          />
        </section>

        <Separator class="my-8" />
      </template>

      <section aria-labelledby="branch-nets-heading">
        <div class="mb-4">
          <SectionHeader heading-id="branch-nets-heading" :icon="Radio" :title="t('nets.nets')" class="mb-1" />
          <p class="text-xs text-muted-foreground">{{ t('nets.sessionsSectionSubtitle') }}</p>
        </div>
        <FilterBar :filters="netFilters">
          <template #search>
              <SearchInput
                v-model="netsSearch"
                :placeholder="t('nets.searchPlaceholder')"
              />
          </template>
            <Select v-model="netsStatusFilter">
              <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{{ t('nets.filterAll') }}</SelectItem>
                  <SelectItem value="active">{{ t('nets.filterActive') }}</SelectItem>
                  <SelectItem value="pending">{{ t('nets.filterPending') }}</SelectItem>
                  <SelectItem value="completed">{{ t('nets.filterCompleted') }}</SelectItem>
                  <SelectItem value="cancelled">{{ t('nets.filterCancelled') }}</SelectItem>
                </SelectContent>
              </Select>
          <template #actions>
            <Button
              v-if="canCreateNet && branch.isActive"
              variant="outline"
              size="sm"
              @click="isCreateNetSheetOpen = true"
            >
              <Plus class="size-4" />
              {{ t('nets.createNet') }}
            </Button>
          </template>
        </FilterBar>

        <div v-if="isLoadingNets" class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
          <NetCardSkeleton v-for="i in 6" :key="i" />
        </div>

        <EmptyState v-else-if="netsFailed" variant="error" @retry="fetchNets()" />

        <EmptyState v-else-if="nets.length === 0" :icon="Radio" :message="netsTotal === 0 ? t('nets.noNetsInBranch') : t('nets.noResults')" />

        <div v-else class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
          <NetCard
            v-for="net in nets"
            :key="net.id"
            :id="net.id"
            :name="net.name"
            :operator-id="net.operator?.id"
            :operator-call-sign="net.operatorCallSign ?? net.operator?.callSign ?? ''"
            :status="getNetStatus(net)"
            :attendee-count="net.attendeeCount"
            :duration-minutes="net.totalDurationMinutes"
            :started-at="net.startedAt"
            :ended-at="net.endedAt"
            :scheduled-at="net.scheduledAt"
            :estimated-duration-minutes="net.estimatedDurationMinutes"
            :has-certificate="!!net.certificateTemplateId"
          />
        </div>

        <div v-if="!isLoadingNets" class="flex flex-wrap items-center justify-between gap-2 pt-4">
          <p v-if="netsTotal > 0 || nets.length > 0" class="text-sm text-muted-foreground order-2 lg:order-1">
            {{ nets.length }}/{{ netsTotal }} {{ t('nets.name') }}
          </p>
          <div v-if="hasMoreNets && !isLoadingNets" class="order-1 lg:order-2 w-full lg:w-auto">
            <LoadMoreButton :loading="isLoadingMoreNets" @load-more="loadMoreNets" />
          </div>
        </div>
      </section>
    </div>

    <EquipmentDetailSheet
      :open="showDetailSheet"
      :equipment-id="detailEquipmentId"
      @update:open="showDetailSheet = $event"
    />

    <EditBranchSheet
      v-if="branch"
      :open="isEditSheetOpen"
      :branch="branch"
      @update:open="isEditSheetOpen = $event"
      @updated="handleBranchUpdated"
    />

    <AddMemberSheet
      v-if="branch && showAddMemberSheet"
      :open="showAddMemberSheet"
      :branch-id="branch.id"
      @update:open="showAddMemberSheet = $event"
      @added="fetchMembers"
    />

    <ConfirmDialog
      v-model:open="showDeleteDialog"
      :title="t('branches.deleteConfirmTitle')"
      :description="t('branches.deleteConfirmDescription')"
      :confirm-label="t('branches.delete')"
      destructive
      :loading="isDeleting"
      :confirm-disabled="deleteBranchNameConfirm.trim() !== branch?.name?.trim()"
      @confirm="deleteBranch"
    >
      <FormField
        v-slot="{ field }"
        :label="t('branches.deleteConfirmTypeName')"
        label-class="text-xs font-normal text-muted-foreground"
        class="space-y-1 py-2"
      >
        <Input
          v-bind="field"
          v-model="deleteBranchNameConfirm"
          type="text"
          :placeholder="branch?.name"
          autocomplete="off"
        />
      </FormField>
    </ConfirmDialog>

    <CreateCommChannelSheet
      v-if="branch"
      :open="isCreateChannelSheetOpen"
      :branch-id="branch.id"
      :branch-city="branch.city"
      @update:open="isCreateChannelSheetOpen = $event"
      @created="handleChannelCreated"
    />

    <CreateCertificateTemplateSheet
      v-if="branch"
      :open="isCreateCertificateTemplateSheetOpen"
      :branch-id="branch.id"
      @update:open="isCreateCertificateTemplateSheetOpen = $event"
      @created="handleCertificateTemplateCreated"
    />

    <EditCertificateTemplateSheet
      v-if="branch && selectedCertificateTemplate"
      :open="isEditCertificateTemplateSheetOpen"
      :branch-id="branch.id"
      :template="selectedCertificateTemplate"
      @update:open="(v) => { isEditCertificateTemplateSheetOpen = v; if (!v) selectedCertificateTemplate = null }"
      @updated="handleCertificateTemplateUpdated"
    />

    <CreateNetSheet
      v-if="branch"
      :open="isCreateNetSheetOpen"
      :default-branch-id="branch.id"
      @update:open="(v) => { isCreateNetSheetOpen = v; if (!v) handleNetCreated() }"
      @created="handleNetCreated"
    />

    <EditNetSchedulerSheet
      :open="isEditSchedulerSheetOpen"
      :scheduler-id="selectedSchedulerId"
      @update:open="(v) => { isEditSchedulerSheetOpen = v; if (!v) handleSchedulerUpdated() }"
      @updated="handleSchedulerUpdated"
    />

    <EditCommChannelSheet
      v-if="selectedChannel"
      :open="isEditChannelSheetOpen"
      :channel="selectedChannel"
      :branch-city="branch?.city"
      @update:open="isEditChannelSheetOpen = $event"
      @updated="handleChannelUpdated"
    />

    <ConfirmDialog
      v-model:open="showDeleteCertificateTemplateDialog"
      :title="t('certificates.deleteConfirmTitle')"
      :description="deleteCertificateTemplateDescription"
      :confirm-label="t('common.delete')"
      destructive
      :loading="isDeletingCertificateTemplate"
      @confirm="deleteCertificateTemplate"
    >
      <ul v-if="contestsUsingCertificateTemplate.length > 0" class="list-disc pl-5 text-muted-foreground text-sm">
        <li v-for="c in contestsUsingCertificateTemplate" :key="c.id">{{ c.name }}</li>
      </ul>
    </ConfirmDialog>

    <ConfirmDialog
      v-model:open="showDeleteChannelDialog"
      :title="t('communicationChannels.deleteConfirmTitle')"
      :description="isLoadingActiveNets ? undefined : t('communicationChannels.deleteConfirmDescription')"
      :confirm-label="t('common.delete')"
      destructive
      :loading="isDeletingChannel"
      :confirm-disabled="activeNetsCount > 0"
      @confirm="deleteChannel"
    >
      <Skeleton v-if="isLoadingActiveNets" class="h-4 w-3/4" />
      <AlertBanner
        v-if="!isLoadingActiveNets && activeNetsCount > 0"
        tone="warning"
        size="sm"
        :message="t('communicationChannels.cannotDeleteWithActiveNets', { count: activeNetsCount })"
      />
    </ConfirmDialog>

    <ConfirmDialog
      v-model:open="showDeactivateChannelDialog"
      :title="t('communicationChannels.deactivateConfirmTitle')"
      :description="isLoadingActiveNets ? undefined : t('communicationChannels.deactivateConfirmDescription')"
      :confirm-label="t('communicationChannels.deactivate')"
      :loading="isDeactivatingChannel"
      @confirm="confirmDeactivateChannel"
    >
      <Skeleton v-if="isLoadingActiveNets" class="h-4 w-3/4" />
      <AlertBanner
        v-if="!isLoadingActiveNets && activeNetsCount > 0"
        tone="warning"
        size="sm"
        :message="t('communicationChannels.activeNetsWarning', { count: activeNetsCount })"
      />
    </ConfirmDialog>

    <DetailSheet v-model:open="showTutorialDialog" :title="tutorialTitle" size="md">
      <div class="tutorial-content text-sm text-foreground wrap-anywhere" v-html="renderMarkdown(tutorialContent.content)" />
      <template #footer="{ close }">
        <Button variant="outline" @click="close">
          {{ t('common.close') }}
        </Button>
      </template>
    </DetailSheet>

    <ConfirmDialog
      v-model:open="showRemoveMemberDialog"
      :title="t('branches.removeMemberConfirmTitle')"
      :description="removeMemberDescription"
      :confirm-label="t('branches.removeMember')"
      destructive
      :loading="isRemovingMember"
      @confirm="confirmRemoveMember"
    />
  </AppLayout>
</template>
