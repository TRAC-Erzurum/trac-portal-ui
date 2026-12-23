<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Radio, UserPlus, Activity as ActivityIcon } from 'lucide-vue-next'
import { EmptyState, LoadMoreButton, SectionHeader } from '@/components/shared'
import { Skeleton } from '@/components/ui/skeleton'

interface Activity {
  id: string
  type: string
  entityType: string
  entityId: string | null
  actorCallSign: string | null
  targetCallSign: string | null
  metadata: Record<string, unknown>
  createdAt: string
}

interface Props {
  activities: Activity[]
  isLoading?: boolean
  hasMore?: boolean
  isLoadingMore?: boolean
  loadFailed?: boolean
}

withDefaults(defineProps<Props>(), {
  isLoading: false,
  hasMore: false,
  isLoadingMore: false,
  loadFailed: false,
})

const emit = defineEmits<{
  loadMore: []
  retry: []
}>()

const { t } = useI18n()

const formatTime = (dateString: string) => {
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMins / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffMins < 1) return t('dashboard.timeNow')
  if (diffMins < 60) return t('dashboard.timeMinutes', { count: diffMins })
  if (diffHours < 24) return t('dashboard.timeHours', { count: diffHours })
  if (diffDays === 1) return t('dashboard.timeYesterday')
  return t('dashboard.timeDays', { count: diffDays })
}

const getActivityIcon = (type: string) => {
  if (type.startsWith('net.')) return Radio
  if (type.startsWith('attendee.')) return UserPlus
  if (type.startsWith('membership.')) return UserPlus
  return ActivityIcon
}

const getActivityText = (activity: Activity) => {
  const { type, actorCallSign, targetCallSign, metadata } = activity
  const netName = metadata?.netName as string || ''
  const branchName = metadata?.branchName as string || ''
  const newRole = metadata?.newRole as string || ''

  switch (type) {
    case 'net.created':
      return t('dashboard.activityNetCreated', { actor: actorCallSign, name: netName })
    case 'net.created_from_scheduler':
      return t('dashboard.activityNetCreated', { actor: actorCallSign, name: netName })
    case 'net.started':
      return t('dashboard.activityNetStarted', { actor: actorCallSign, name: netName })
    case 'net.ended':
      return t('dashboard.activityNetEnded', { actor: actorCallSign, name: netName })
    case 'attendee.added':
      return t('dashboard.activityAttendeeAdded', { callSign: targetCallSign, net: netName })
    case 'membership.approved':
      return t('dashboard.activityMembershipApproved', { target: targetCallSign, branch: branchName })
    case 'membership.rejected':
      return t('dashboard.activityMembershipRejected', { target: targetCallSign, branch: branchName })
    case 'membership.removed':
      return t('dashboard.activityMembershipRemoved', { target: targetCallSign, branch: branchName })
    case 'membership.role_updated':
      return t('dashboard.activityMembershipRoleUpdated', {
        actor: actorCallSign,
        target: targetCallSign || t('dashboard.unknownOperator'),
        branch: branchName,
        role: t(`roles.${newRole}`),
      })
    case 'account.google_password_replaced':
      return t('dashboard.activityGooglePasswordReplaced')
    default:
      return type
  }
}

</script>

<template>
  <section class="flex h-77.5 max-h-77.5 flex-col min-h-0 shrink-0">
    <SectionHeader size="sm" class="shrink-0" :icon="ActivityIcon" :title="t('dashboard.recentActivity')" />
    
    <div v-if="isLoading" class="space-y-3 shrink-0">
      <div v-for="i in 3" :key="i" class="flex items-center gap-3">
        <Skeleton class="size-2 rounded-full" />
        <Skeleton class="h-4 flex-1" />
        <Skeleton class="h-4 w-16" />
      </div>
    </div>
    
    <EmptyState v-else-if="loadFailed && activities.length === 0" compact variant="error" class="shrink-0" @retry="emit('retry')" />

    <EmptyState v-else-if="activities.length === 0" compact class="shrink-0" :message="t('dashboard.noActivity')" />
    
    <template v-else>
      <div
        class="space-y-2 flex-1 min-h-0 overflow-y-auto pr-2"
      >
        <div
          v-for="activity in activities"
          :key="activity.id"
          class="flex items-start gap-3"
        >
          <component
            :is="getActivityIcon(activity.type)"
            class="size-4 text-muted-foreground flex-shrink-0 mt-0.5"
          />
          <div class="flex-1 min-w-0">
            <p class="text-sm leading-snug">{{ getActivityText(activity) }}</p>
            <p class="text-xs text-muted-foreground mt-0.5">{{ formatTime(activity.createdAt) }}</p>
          </div>
        </div>

        <div v-if="isLoadingMore" class="flex items-center gap-3 py-2">
          <Skeleton class="size-4" />
          <Skeleton class="h-4 flex-1" />
        </div>

        <LoadMoreButton
          v-if="hasMore"
          size="sm"
          class="mt-3 w-full lg:w-auto"
          :loading="isLoadingMore"
          @load-more="emit('loadMore')"
        />
      </div>
    </template>
  </section>
</template>
