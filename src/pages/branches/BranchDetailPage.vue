<script setup lang="ts">
import { computed, onMounted, ref, toRaw, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Award, CalendarRange, ChevronRight, Edit, Mail, MapPin, Package, Phone, Plus, Radio, TowerControl, Trash2, Users } from 'lucide-vue-next'
import EditBranchSheet from '@/components/branches/EditBranchSheet.vue'
import AddMemberSheet from '@/components/branches/AddMemberSheet.vue'
import MemberRow from '@/components/branches/MemberRow.vue'
import EquipmentRow from '@/components/inventory/EquipmentRow.vue'
import EquipmentDetailSheet from '@/components/inventory/EquipmentDetailSheet.vue'
import CertificateTemplateRow from '@/components/certificates/CertificateTemplateRow.vue'
import CreateCertificateTemplateSheet from '@/components/certificates/CreateCertificateTemplateSheet.vue'
import EditCertificateTemplateSheet from '@/components/certificates/EditCertificateTemplateSheet.vue'
import type { CertificateTemplate } from '@/components/certificates/EditCertificateTemplateSheet.vue'
import ChannelRow from '@/components/infrastructure/ChannelRow.vue'
import ChannelDetailSheet from '@/components/infrastructure/ChannelDetailSheet.vue'
import CreateCommChannelSheet from '@/components/infrastructure/CreateCommChannelSheet.vue'
import EditCommChannelSheet from '@/components/infrastructure/EditCommChannelSheet.vue'
import CreateNetSheet from '@/components/nets/CreateNetSheet.vue'
import EditNetSchedulerSheet from '@/components/nets/EditNetSchedulerSheet.vue'
import NetRow from '@/components/nets/NetRow.vue'
import SchedulerRow from '@/components/nets/SchedulerRow.vue'
import PastSchedulersSection from '@/components/nets/PastSchedulersSection.vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import CommunityModule from '@/components/dashboard/CommunityModule.vue'
import NetsAttendeesTrendWidget from '@/components/dashboard/widgets/NetsAttendeesTrendWidget.vue'
import {
  AlertBanner,
  ConfirmDialog,
  DetailSheet,
  EmptyState,
  FormField,
  ListCountLine,
  ListGroupHeader,
  ListRowSkeleton,
  ListToolbar,
  LoadMoreButton,
  DetailPageSkeleton,
  SectionHeader,
  StatusBadge,
  ActionMenu,
  type ActionMenuItem,
  type ListShortcut,
} from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useAsyncStaleGuard, useFormat, useListQuery } from '@/composables'
import { useAuthStore } from '@/stores/auth'
import { translateError } from '@/i18n'
import { api, loadFailureState, type ApiError, type LoadState } from '@/lib/api'
import { facetCount, facetOptions, groupConsecutive, withFacetCounts, type FilterOption, type ListFilter } from '@/lib/filters'
import { formatCallSign, formatCommunicationChannelLabel } from '@/lib/formatters'
import { INACTIVE_TONE, MEMBERSHIP_STATUS_TONE, NET_STATUS_TONE } from '@/lib/status-tones'
import { buildTutorialContent } from '@/lib/tutorial-content'
import type { CommunicationChannel } from '@/types/communication-channel'
import type { FacetedList, Facets } from '@/types/facets'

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

interface BranchNet {
  id: string
  name: string
  startedAt: string | null
  endedAt: string | null
  scheduledAt?: string | null
  createdAt?: string
  attendeeCount: number
  operatorCallSign?: string | null
  operator?: { callSign?: string } | null
  callSign?: string | null
  branch?: { name?: string }
  branchCallSign?: { callSign?: string } | null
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
const channelFacets = ref<Facets>()
const channelQuery = useListQuery(
  { search: '', type: '', city: '', district: '', active: '', sort: 'type' },
  {
    prefix: 'channels',
    allowed: {
      type: ['vhf_uhf_repeater', 'echolink', 'aprs'],
      active: ['true', 'false'],
      sort: ['type', 'name', 'city'],
    },
  },
)
const isChannelDetailOpen = ref(false)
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
const memberFacets = ref<Facets>()
/** Whether the loaded rows are the pending requests. */
const membersPendingShown = ref(false)
const memberQuery = useListQuery(
  { search: '', role: '', status: '' },
  { prefix: 'members', allowed: { role: ['president', 'admin', 'member', 'volunteer'], status: ['pending'] } },
)
const updatingRoleMembershipId = ref<string | null>(null)
const showRemoveMemberDialog = ref(false)
const memberToRemove = ref<BranchMember | null>(null)
const isRemovingMember = ref(false)
const isJoining = ref(false)
const userMembership = ref<{ status: string; role?: string; rejectionReason?: string | null } | null>(null)

const nets = ref<BranchNet[]>([])
const netsTotal = ref(0)
const netFacets = ref<Facets>()
const netsPageSize = 6
const hasMoreNets = ref(true)
const isLoadingNets = ref(true)
const isLoadingMoreNets = ref(false)
const netQuery = useListQuery(
  { search: '', status: '', dateFilter: '', sort: 'newest' },
  {
    prefix: 'nets',
    allowed: {
      status: ['active', 'pending', 'completed', 'cancelled'],
      dateFilter: ['week', 'month', '3months'],
      sort: ['newest', 'oldest', 'name', 'attendees'],
    },
  },
)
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

function handleEquipmentClick(id: string) {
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
    membersPage.value = 1
    isLoadingMembers.value = true
    membersFailed.value = false
  }

  try {
    const params = new URLSearchParams(memberQuery.params.value as Record<string, string>)
    if (!canManageMembers.value) params.delete('status')
    params.set('pageNumber', String(membersPage.value))
    params.set('pageSize', String(membersPageSize))
    const pendingRequested = params.get('status') === 'pending'

    const response = await api.get<FacetedList<BranchMember>>(`/branches/${route.params.id}/members?${params.toString()}`)

    if (!membersListGuard.isCurrent(token)) {
      return
    }

    members.value = append ? [...members.value, ...response.data] : response.data
    membersPendingShown.value = pendingRequested
    membersTotal.value = response.total
    if (!append) {
      memberFacets.value = response.facets
      // The shortcut is hidden at 0, so leave a filter it could no longer clear.
      if (pendingRequested && response.total === 0 && facetCount(response.facets, 'status', 'pending') === 0) {
        memberQuery.reset('status')
      }
    }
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
    membersTotal.value = 0
    memberFacets.value = undefined
    hasMoreMembers.value = false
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


const fetchChannels = async (append = false) => {
  if (!route.params.id) return
  const token = append ? branchChannelsListGuard.beginAppend() : branchChannelsListGuard.beginReplace()
  if (append) {
    isLoadingMoreChannels.value = true
  } else {
    channelPage.value = 1
    isLoadingChannels.value = true
    channelsFailed.value = false
  }

  try {
    const params = new URLSearchParams(channelQuery.params.value as Record<string, string>)
    params.set('pageNumber', String(channelPage.value))
    params.set('pageSize', String(channelPageSize))
    if (canManage.value) params.set('includeInactive', 'true')

    const response = await api.get<FacetedList<CommunicationChannel>>(`/branches/${route.params.id}/communication-channel?${params.toString()}`)

    if (!branchChannelsListGuard.isCurrent(token)) {
      return
    }

    channels.value = append ? [...channels.value, ...response.data] : response.data
    channelsTotal.value = response.total
    if (!append) {
      channelFacets.value = response.facets
      // The shortcut is hidden at 0, so leave a filter it could no longer clear.
      if (channelQuery.applied.value.active === 'false' && response.total === 0 && facetCount(response.facets, 'active', 'false') === 0) {
        channelQuery.reset('active')
      }
    }
    hasMoreChannels.value = channels.value.length < response.total
  } catch (error) {
    if (!branchChannelsListGuard.isCurrent(token)) {
      return
    }
    if (append) {
      channelPage.value--
      toast.error(translateError((error as ApiError).message))
    } else {
      channels.value = []
      channelsTotal.value = 0
      channelFacets.value = undefined
      hasMoreChannels.value = false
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

const openChannelDetail = (channel: CommunicationChannel) => {
  selectedChannel.value = channel
  isChannelDetailOpen.value = true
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

/** Narrow screens: the row opens a Sheet with the actions (D55). */
const actionsTemplate = ref<CertificateTemplate | null>(null)
const openCertificateTemplateActions = (template: CertificateTemplate) => {
  actionsTemplate.value = template
}

const editFromActions = () => {
  const template = actionsTemplate.value
  actionsTemplate.value = null
  if (template) openEditCertificateTemplate(template)
}

const deleteFromActions = () => {
  const template = actionsTemplate.value
  actionsTemplate.value = null
  if (template) openDeleteCertificateTemplateDialog(template)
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
  if (append) {
    isLoadingMoreNets.value = true
  } else {
    isLoadingNets.value = true
    netsFailed.value = false
  }

  try {
    const params = new URLSearchParams({
      ...(netQuery.params.value as Record<string, string>),
      limit: String(netsPageSize),
      offset: String(append ? nets.value.length : 0),
    })

    const response = await api.get<FacetedList<BranchNet>>(`/branches/${route.params.id}/nets?${params.toString()}`)

    if (!branchNetsListGuard.isCurrent(token)) {
      return
    }

    nets.value = append ? [...nets.value, ...response.data] : response.data
    netsTotal.value = response.total
    if (!append) netFacets.value = response.facets
    hasMoreNets.value = nets.value.length < response.total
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
    netFacets.value = undefined
    netsFailed.value = true
  } finally {
    if (branchNetsListGuard.isCurrent(token)) {
      isLoadingNets.value = false
      isLoadingMoreNets.value = false
    }
  }
}

const loadMoreNets = () => fetchNets(true)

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

const getNetStatus = (net: BranchNet): 'active' | 'pending' | 'completed' | 'cancelled' => {
  if (net.endedAt && !net.startedAt) return 'cancelled'
  if (net.endedAt) return 'completed'
  if (net.startedAt) return 'active'
  return 'pending'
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

watch(memberQuery.params, () => fetchMembers())
watch(channelQuery.params, () => fetchChannels())
watch(netQuery.params, () => fetchNets())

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


const format = useFormat()

const channelFilters = computed<ListFilter[]>(() => {
  const { type, city, district } = channelQuery.state
  const withSelected = (options: FilterOption[], selected: string) => [
    { value: '', label: t('list.all') },
    ...options,
    ...(selected && !options.some((o) => o.value === selected) ? [{ value: selected, label: selected }] : []),
  ]
  const types = ['vhf_uhf_repeater', 'echolink', 'aprs'].map((value) => ({ value, label: t(`communicationChannels.types.${value}`) }))
  return [
    { key: 'type', label: t('list.filter.type'), value: type, options: [{ value: '', label: t('list.all') }, ...withFacetCounts(types, channelFacets.value, 'type')] },
    { key: 'city', label: t('list.filter.city'), value: city, options: withSelected(facetOptions(channelFacets.value, 'city'), city) },
    { key: 'district', label: t('list.filter.district'), value: district, collapses: true, options: withSelected(facetOptions(channelFacets.value, 'district'), district) },
  ]
})
const channelSortOptions = computed<FilterOption[]>(() => [
  { value: 'type', label: t('list.sortBy.type') },
  { value: 'name', label: t('list.sortBy.name') },
  { value: 'city', label: t('list.sortBy.city') },
])
const channelShortcut = computed<ListShortcut>(() => {
  const count = facetCount(channelFacets.value, 'active', 'false')
  return { key: 'active', value: 'false', current: channelQuery.state.active, count, label: t('list.shortcut.inactive', { count }), tone: INACTIVE_TONE }
})
const channelGroups = computed(() => groupConsecutive(channels.value, (ch) => ch.type))
const channelQueryActive = computed(() => Object.keys(channelQuery.params.value).some((key) => key !== 'sort'))

const memberFilters = computed<ListFilter[]>(() => [
  {
    key: 'role',
    label: t('list.filter.role'),
    value: memberQuery.state.role,
    options: withFacetCounts(
      [{ value: '', label: t('list.all') }, ...['president', 'admin', 'member', 'volunteer'].map((value) => ({ value, label: t(`roles.${value}`) }))],
      memberFacets.value,
      'role',
    ),
  },
])
const memberShortcut = computed<ListShortcut | undefined>(() => {
  if (!canManageMembers.value) return undefined
  const count = facetCount(memberFacets.value, 'status', 'pending')
  return { key: 'status', value: 'pending', current: memberQuery.state.status, count, label: t('list.shortcut.pending', { count }), tone: MEMBERSHIP_STATUS_TONE.pending }
})
const memberQueryActive = computed(() => Object.keys(memberQuery.params.value).length > 0)

const netFilters = computed<ListFilter[]>(() => [
  {
    key: 'status',
    label: t('list.filter.status'),
    value: netQuery.state.status,
    options: withFacetCounts(
      [{ value: '', label: t('list.all') }, ...(['active', 'pending', 'completed', 'cancelled'] as const).map((value) => ({ value, label: t(`nets.status${value[0]!.toUpperCase()}${value.slice(1)}`) }))],
      netFacets.value,
      'status',
    ),
  },
  {
    key: 'dateFilter',
    label: t('list.filter.date'),
    value: netQuery.state.dateFilter,
    options: withFacetCounts(
      [{ value: '', label: t('nets.dateAll') }, { value: 'week', label: t('nets.dateWeek') }, { value: 'month', label: t('nets.dateMonth') }, { value: '3months', label: t('nets.date3Months') }],
      netFacets.value,
      'dateFilter',
    ),
  },
])
const netSortOptions = computed<FilterOption[]>(() => [
  { value: 'newest', label: t('list.sortBy.newest') },
  { value: 'oldest', label: t('list.sortBy.oldest') },
  { value: 'name', label: t('list.sortBy.name') },
  { value: 'attendees', label: t('list.sortBy.attendees') },
])
const netShortcut = computed<ListShortcut>(() => {
  const count = facetCount(netFacets.value, 'status', 'active')
  return { key: 'status', value: 'active', current: netQuery.state.status, count, label: t('list.p9.activeNets', { count }), tone: NET_STATUS_TONE.active }
})
const netGroups = computed(() => groupConsecutive(nets.value, (net) => (net.scheduledAt || net.startedAt || net.createdAt || '').slice(0, 7)))
const netQueryActive = computed(() => Object.keys(netQuery.params.value).some((key) => key !== 'sort'))

function monthLabel(key: string) {
  return key ? format.monthYear(`${key}-01T12:00:00`) : '—'
}
function netBranchLabel(net: BranchNet) {
  const name = net.branch?.name ?? branch.value?.name ?? ''
  const callSign = net.callSign ?? net.branchCallSign?.callSign
  return callSign ? `${callSign} · ${name}` : name
}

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

          <ListRowSkeleton v-if="branchEquipmentLoading" :count="3" />
          <EmptyState v-else-if="equipmentFailed" variant="error" @retry="fetchBranchEquipment" />
          <EmptyState v-else-if="branchEquipmentTotal === 0" :icon="Package" :message="t('inventory.noEquipmentYet')" />
          <template v-else>
            <EquipmentRow v-for="eq in branchEquipment" :key="eq.id" :equipment="eq" @select="handleEquipmentClick" />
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

      <section class="space-y-4">
        <SectionHeader :icon="TowerControl" :title="t('communicationChannels.title')" class="mb-0" />
        <div v-if="canManage && branch.isActive" class="flex justify-end">
          <Button variant="outline" size="sm" @click="isCreateChannelSheetOpen = true">
            <Plus class="size-4" />
            {{ t('communicationChannels.create') }}
          </Button>
        </div>
        <ListToolbar
          v-model:search="channelQuery.state.search"
          :search-placeholder="t('list.search.channel')"
          :filters="channelFilters"
          :total="channelsTotal"
          :entity="t('list.entity.channel')"
          @change="channelQuery.set"
        />
        <ListCountLine
          :shown="channels.length"
          :total="channelsTotal"
          :entity="t('list.entity.channel')"
          :loading="isLoadingChannels"
          :shortcut="channelShortcut"
          :sort="channelQuery.state.sort"
          :sort-options="channelSortOptions"
          @change="channelQuery.set"
        />
        <ListRowSkeleton v-if="isLoadingChannels" />
        <EmptyState v-else-if="channelsFailed" variant="error" @retry="fetchChannels()" />
        <EmptyState v-else-if="channels.length === 0" :icon="TowerControl" :message="channelQueryActive ? t('common.noResults') : t('communicationChannels.noInfrastructure')" />
        <div v-else>
          <template v-for="group in channelGroups" :key="group.key">
            <ListGroupHeader
              v-if="channelQuery.applied.value.sort === 'type'"
              :label="t(`communicationChannels.types.${group.key}`)"
              :count="facetCount(channelFacets, 'type', group.key)"
            />
            <ChannelRow
              v-for="ch in group.items"
              :key="ch.id"
              :channel="ch"
              :can-manage="canManage"
              :branch-city="branch?.city"
              :show-branch="false"
              @select="openChannelDetail"
              @edit="openEditChannel"
              @delete="openDeleteChannelDialog"
              @toggle-status="toggleChannelStatus"
              @open-tutorial="openTutorial"
            />
          </template>
        </div>
        <div v-if="hasMoreChannels && !isLoadingChannels" class="flex justify-center">
          <LoadMoreButton :loading="isLoadingMoreChannels" @load-more="loadMoreChannels" />
        </div>
      </section>

      <Separator class="my-8" />

      <template v-if="isBranchMember">
        <section class="space-y-4">
          <SectionHeader :icon="Users" :title="t('branches.members')" class="mb-0" />
          <div v-if="canManageMembers && !branch.isHeadquarters" class="flex justify-end">
            <Button variant="outline" size="sm" @click="showAddMemberSheet = true">
              <Plus class="size-4" />
              {{ t('branches.addMember') }}
            </Button>
          </div>
          <ListToolbar
            v-model:search="memberQuery.state.search"
            :search-placeholder="t('list.search.member')"
            :filters="memberFilters"
            :total="membersTotal"
            :entity="t('list.entity.member')"
            @change="memberQuery.set"
          />
          <ListCountLine
            :shown="members.length"
            :total="membersTotal"
            :entity="t('list.entity.member')"
            :loading="isLoadingMembers"
            :shortcut="memberShortcut"
            @change="memberQuery.set"
          />
          <ListRowSkeleton v-if="isLoadingMembers" />
          <EmptyState v-else-if="membersFailed" variant="error" @retry="fetchMembers()" />
          <EmptyState v-else-if="members.length === 0" :icon="Users" :message="memberQueryActive ? t('common.noResults') : t('branches.noMembers')" />
          <div v-else>
            <MemberRow
              v-for="m in members"
              :key="m.id"
              :role="m.role"
              :operator-id="m.operatorId"
              :operator="m.operator ?? undefined"
              :pending="membersPendingShown"
              :can-change-role="canChangeRole(m)"
              :can-remove="canRemoveMember(m)"
              @role-change="(role) => updateMemberRole(m.id, role)"
              @remove="openRemoveMemberDialog(m)"
            />
          </div>
          <div v-if="hasMoreMembers && !isLoadingMembers" class="flex justify-center">
            <LoadMoreButton :loading="isLoadingMoreMembers" :failed="loadMoreMembersFailed" @load-more="loadMoreMembers" />
          </div>
        </section>

        <Separator class="my-8" />
      </template>

      <section>
        <SectionHeader :icon="Award" :title="t('certificates.title')" />
        <div v-if="canManage && branch.isActive" class="flex justify-end mb-4">
          <Button variant="outline" size="sm" @click="isCreateCertificateTemplateSheetOpen = true">
            <Plus class="size-4" />
            {{ t('certificates.create') }}
          </Button>
        </div>
        <ListRowSkeleton v-if="isLoadingCertificateTemplates" :count="3" media="left" />
        <EmptyState v-else-if="templatesFailed" variant="error" @retry="fetchCertificateTemplates" />
        <EmptyState v-else-if="certificateTemplates.length === 0" :icon="Award" :message="t('certificates.noTemplates')" />
        <div v-else>
          <CertificateTemplateRow
            v-for="tpl in certificateTemplates"
            :key="tpl.id"
            :template="tpl"
            :can-manage="canManage"
            @select="openCertificateTemplateActions"
            @edit="openEditCertificateTemplate"
            @delete="openDeleteCertificateTemplateDialog"
          />
        </div>
      </section>

      <template v-if="canCreateNet">
        <Separator class="my-8" />

        <section aria-labelledby="branch-schedulers-heading">
          <div class="mb-2">
            <SectionHeader heading-id="branch-schedulers-heading" :icon="CalendarRange" :title="t('scheduler.title')" class="mb-1" />
            <p class="text-xs text-muted-foreground">{{ t('scheduler.sectionSubtitle') }}</p>
          </div>
          <ListRowSkeleton v-if="isLoadingSchedulers" :count="3" />
          <EmptyState v-else-if="schedulersFailed" variant="error" @retry="fetchSchedulers()" />
          <EmptyState v-else-if="schedulers.length === 0" :message="t('common.noResults')" />
          <div v-else>
            <SchedulerRow v-for="s in schedulers" :key="s.id" :scheduler="s" :editable="canCreateNet" @edit="openEditScheduler(s.id)" @updated="handleSchedulerUpdated" />
          </div>
          <div v-if="hasMoreSchedulers && !isLoadingSchedulers" class="flex justify-center pt-4">
            <LoadMoreButton :loading="isLoadingMoreSchedulers" :failed="loadMoreSchedulersFailed" @load-more="loadMoreSchedulers" />
          </div>
          <PastSchedulersSection
            :query="schedulerBranchQuery"
            :refresh-key="schedulerRefreshKey"
            :show-edit-button="canCreateNet"
            @edit="openEditScheduler"
            @updated="handleSchedulerUpdated"
          />
        </section>
      </template>

      <Separator class="my-8" />

      <section aria-labelledby="branch-nets-heading" class="space-y-4">
        <div>
          <SectionHeader heading-id="branch-nets-heading" :icon="Radio" :title="t('nets.nets')" class="mb-1" />
          <p class="text-xs text-muted-foreground">{{ t('nets.sessionsSectionSubtitle') }}</p>
        </div>
        <div v-if="canCreateNet && branch.isActive" class="flex justify-end">
          <Button variant="outline" size="sm" @click="isCreateNetSheetOpen = true">
            <Plus class="size-4" />
            {{ t('nets.createNet') }}
          </Button>
        </div>
        <ListToolbar
          v-model:search="netQuery.state.search"
          :search-placeholder="t('list.search.net')"
          :filters="netFilters"
          :total="netsTotal"
          :entity="t('list.entity.net')"
          @change="netQuery.set"
        />
        <ListCountLine
          :shown="nets.length"
          :total="netsTotal"
          :entity="t('list.entity.net')"
          :loading="isLoadingNets"
          :shortcut="netShortcut"
          :sort="netQuery.state.sort"
          :sort-options="netSortOptions"
          @change="netQuery.set"
        />
        <ListRowSkeleton v-if="isLoadingNets" />
        <EmptyState v-else-if="netsFailed" variant="error" @retry="fetchNets()" />
        <EmptyState v-else-if="nets.length === 0" :icon="Radio" :message="netQueryActive ? t('nets.noResults') : t('nets.noNetsInBranch')" />
        <div v-else>
          <template v-for="group in netGroups" :key="group.key">
            <ListGroupHeader
              v-if="netQuery.applied.value.sort === 'newest' || netQuery.applied.value.sort === 'oldest'"
              :label="monthLabel(group.key)"
              :count="facetCount(netFacets, 'month', group.key)"
            />
            <NetRow
              v-for="net in group.items"
              :key="net.id"
              :id="net.id"
              :name="net.name"
              :date-time="format.dateTime(net.startedAt ?? net.scheduledAt ?? net.createdAt)"
              :branch-label="netBranchLabel(net)"
              :attendee-count="net.attendeeCount"
              :operator-call-sign="net.operatorCallSign ?? net.operator?.callSign ?? undefined"
              :status="getNetStatus(net)"
            />
          </template>
        </div>
        <div v-if="hasMoreNets && !isLoadingNets" class="flex justify-center">
          <LoadMoreButton :loading="isLoadingMoreNets" @load-more="loadMoreNets" />
        </div>
      </section>
    </div>

    <ChannelDetailSheet
      v-model:open="isChannelDetailOpen"
      :channel="selectedChannel"
      :can-manage="canManage"
      :branch-name="branch?.name"
      :branch-city="branch?.city"
      @edit="openEditChannel"
      @delete="openDeleteChannelDialog"
      @toggle-status="toggleChannelStatus"
      @open-tutorial="openTutorial"
    />

    <DetailSheet
      :open="!!actionsTemplate"
      :title="actionsTemplate?.name ?? ''"
      @update:open="(open) => { if (!open) actionsTemplate = null }"
    >
      <template #footer>
        <Button variant="destructive" @click="deleteFromActions">
          <Trash2 class="size-4" />
          {{ t('common.delete') }}
        </Button>
        <Button @click="editFromActions">
          <Edit class="size-4" />
          {{ t('common.edit') }}
        </Button>
      </template>
    </DetailSheet>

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
