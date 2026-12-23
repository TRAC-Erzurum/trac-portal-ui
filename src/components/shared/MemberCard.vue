<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter } from 'vue-router'
import { ChevronRight, ShieldCheck, Trash2 } from 'lucide-vue-next'
import { Card } from '@/components/ui/card'
import { UserAvatar } from '@/components/ui/user-avatar'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import StatusBadge from '@/components/shared/StatusBadge.vue'
import ActionMenu, { type ActionMenuItem } from './ActionMenu.vue'
import { formatCallSign } from '@/lib/formatters'
import { roleShowsShield, roleTone } from '@/lib/status-tones'

interface Props {
  id: string
  userId?: string
  operatorId?: string
  role: string
  user?: {
    id: string
    fullName?: string
    picture?: string
    globalRole?: string
    operator?: {
      id?: string
      callSign?: string
      prefix?: string
      suffix?: string
    }
  }
  canManage?: boolean
  canChangeRole?: boolean
  canRemove?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  canManage: false,
  canChangeRole: false,
  canRemove: false
})

const emit = defineEmits<{
  'role-change': [membershipId: string, role: string]
  'remove': [membershipId: string]
}>()

const { t } = useI18n()
const router = useRouter()

const displayName = computed(() => {
  const op = props.user?.operator
  if (op?.callSign) {
    return formatCallSign({
      callSign: op.callSign ?? '',
      prefix: op.prefix,
      suffix: op.suffix
    })
  }
  return props.user?.fullName || t('common.unknown')
})

const userFullName = computed(() => {
  return props.user?.fullName || ''
})

const badgeRole = computed(() => (props.user?.globalRole === 'super_admin' ? 'super_admin' : props.role))

const handleRoleChange = (role: any) => {
  if (role && typeof role === 'string') {
    emit('role-change', props.id, role)
  }
}

const detailLink = computed(() => {
  const opId = props.operatorId || props.user?.operator?.id
  return opId ? `/operators/${opId}` : null
})

const goToDetail = () => {
  if (detailLink.value) router.push(detailLink.value)
}

const cardActions = computed<ActionMenuItem[]>(() => {
  const actions: ActionMenuItem[] = []
  if (props.operatorId || props.user?.operator?.id) {
    actions.push({ key: 'detail', label: t('common.detail'), icon: ChevronRight, onSelect: goToDetail })
  }
  if (props.canManage && props.canRemove) {
    actions.push({ key: 'remove', label: t('branches.removeMember'), icon: Trash2, destructive: true, onSelect: () => emit('remove', props.id) })
  }
  return actions
})
</script>

<template>
  <Card class="w-full">
    <div class="flex items-center gap-3 min-w-0 flex-1">
      <UserAvatar :picture="user?.picture" class="size-10 flex-shrink-0" />
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <RouterLink
            v-if="detailLink"
            :to="detailLink"
            class="rounded-md font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {{ displayName }}
          </RouterLink>
          <span v-else class="font-semibold">{{ displayName }}</span>
          <StatusBadge :tone="roleTone(badgeRole)" size="sm">
            <template v-if="roleShowsShield(badgeRole)" #icon><ShieldCheck /></template>
            {{ t(`roles.${badgeRole}`) }}
          </StatusBadge>
        </div>
        <p v-if="userFullName" class="text-sm text-muted-foreground truncate">
          {{ userFullName }}
        </p>
      </div>
    </div>
    <div class="mt-auto flex items-center justify-end gap-1 pt-1.5 pb-0 border-t">
      <Select
        v-if="canManage && canChangeRole"
        :model-value="role"
        @update:model-value="handleRoleChange"
      >
        <SelectTrigger class="w-28 h-7">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="volunteer">{{ t('roles.volunteer') }}</SelectItem>
          <SelectItem value="member">{{ t('roles.member') }}</SelectItem>
          <SelectItem value="admin">{{ t('roles.admin') }}</SelectItem>
          <SelectItem value="president">{{ t('roles.president') }}</SelectItem>
        </SelectContent>
      </Select>
      <ActionMenu :actions="cardActions" />
    </div>
  </Card>
</template>
