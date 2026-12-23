<script setup lang="ts">
import { filterChip } from '@/lib/filters'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Key, ShieldCheck } from 'lucide-vue-next'
import AppLayout from '@/components/layout/AppLayout.vue'
import ResetPasswordSheet from '@/components/admin/ResetPasswordSheet.vue'
import { EmptyState, FilterBar, IconButton, LoadMoreButton, SearchInput, StatusBadge } from '@/components/shared'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAsyncStaleGuard, useFormat } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { roleShowsShield, roleTone } from '@/lib/status-tones'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

interface UserListItem {
  id: string
  email: string
  fullName: string
  globalRole: string
  role: string
  createdAt: string
  operator: { id: string; callSign: string } | null
}

interface UsersListResponse {
  data: UserListItem[]
  total: number
  limit: number
  offset: number
}

type OperatorFilter = 'all' | 'with' | 'without'

const { t } = useI18n()
const { dateTime } = useFormat()

const users = ref<UserListItem[]>([])
const total = ref(0)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const loadFailed = ref(false)
const search = ref('')
const operatorFilter = ref<OperatorFilter>('all')
const offset = ref(0)
const pageSize = 24
const hasMore = ref(false)

const resetPasswordUser = ref<UserListItem | null>(null)
const showResetPasswordSheet = ref(false)

const usersListGuard = useAsyncStaleGuard()

let searchTimeout: ReturnType<typeof setTimeout> | null = null

const resetPasswordLabel = computed(() => {
  const user = resetPasswordUser.value
  if (!user) return ''
  return user.operator?.callSign || user.fullName || user.email
})

async function fetchUsers(append = false) {
  const token = append ? usersListGuard.beginAppend() : usersListGuard.beginReplace()
  if (append) {
    isLoadingMore.value = true
  } else {
    isLoading.value = true
    loadFailed.value = false
  }

  try {
    const params = new URLSearchParams()
    params.set('limit', String(pageSize))
    params.set('offset', String(offset.value))
    if (search.value.trim()) params.set('search', search.value.trim())
    if (operatorFilter.value === 'with') params.set('hasOperator', 'true')
    if (operatorFilter.value === 'without') params.set('hasOperator', 'false')

    const response = await api.get<UsersListResponse>(`/user/admin/list?${params.toString()}`)

    if (!usersListGuard.isCurrent(token)) return

    if (append) {
      users.value = [...users.value, ...response.data]
    } else {
      users.value = response.data
    }

    total.value = response.total
    hasMore.value = users.value.length < response.total
  } catch (e) {
    if (!usersListGuard.isCurrent(token)) return
    const error = e as ApiError
    if (append) {
      offset.value -= pageSize
    toast.error(translateError(error.message))
      return
    }
    users.value = []
    total.value = 0
    hasMore.value = false
    loadFailed.value = true
  } finally {
    if (usersListGuard.isCurrent(token)) {
      isLoading.value = false
      isLoadingMore.value = false
    }
  }
}

function handleSearch() {
  if (searchTimeout) clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    offset.value = 0
    fetchUsers()
  }, 300)
}

function handleFilterChange() {
  offset.value = 0
  fetchUsers()
}

function loadMore() {
  offset.value += pageSize
  fetchUsers(true)
}

function openResetPassword(user: UserListItem) {
  resetPasswordUser.value = user
  showResetPasswordSheet.value = true
}

function roleLabel(role: string) {
  const key = `roles.${role}`
  const translated = t(key)
  return translated === key ? role : translated
}

watch(search, handleSearch)
watch(operatorFilter, handleFilterChange)

onMounted(() => {
  fetchUsers()
})

const activeFilters = computed(() => [
  ...filterChip('operator', operatorFilter, 'all', (v) => t(v === 'with' ? 'userManagement.operatorWith' : 'userManagement.operatorWithout')),
])
</script>

<template>
  <AppLayout :title="t('nav.userManagement')">
    <FilterBar :filters="activeFilters" class="mb-6">
      <template #search>
        <SearchInput v-model="search" :placeholder="t('userManagement.searchPlaceholder')" />
      </template>
      <Select v-model="operatorFilter">
        <SelectTrigger>
          <SelectValue :placeholder="t('userManagement.operatorFilter')" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{{ t('userManagement.operatorAll') }}</SelectItem>
          <SelectItem value="with">{{ t('userManagement.operatorWith') }}</SelectItem>
          <SelectItem value="without">{{ t('userManagement.operatorWithout') }}</SelectItem>
        </SelectContent>
      </Select>
    </FilterBar>

    <div v-if="isLoading" class="space-y-3">
      <Skeleton v-for="i in 6" :key="i" class="h-24 rounded-lg" />
    </div>

    <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchUsers()" />
    <EmptyState v-else-if="users.length === 0" :message="t('userManagement.empty')" />

    <div v-else class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
      <Card
        v-for="user in users"
        :key="user.id"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0 flex-1 space-y-1">
            <p class="font-medium truncate">{{ user.fullName || user.email }}</p>
            <p class="text-sm text-muted-foreground truncate">{{ user.email }}</p>
          </div>
          <IconButton
            :label="t('admin.resetPassword')"
            @click="openResetPassword(user)"
          >
            <Key class="size-4" />
          </IconButton>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <StatusBadge :tone="roleTone(user.role)">
            <template v-if="roleShowsShield(user.role)" #icon><ShieldCheck /></template>
            {{ roleLabel(user.role) }}
          </StatusBadge>
          <StatusBadge
            v-if="user.globalRole && user.globalRole !== user.role"
            :tone="roleTone(user.globalRole)"
          >
            <template v-if="roleShowsShield(user.globalRole)" #icon><ShieldCheck /></template>
            {{ roleLabel(user.globalRole) }}
          </StatusBadge>
          <span v-if="user.operator?.callSign" class="font-mono font-medium">
            {{ user.operator.callSign }}
          </span>
          <StatusBadge v-else>{{ t('userManagement.noOperator') }}</StatusBadge>
        </div>

        <p class="text-xs text-muted-foreground">
          {{ t('userManagement.registeredAt') }}: {{ dateTime(user.createdAt) }}
        </p>
      </Card>
    </div>

    <div v-if="hasMore && !isLoading" class="pt-4 pb-16 lg:pb-0">
      <LoadMoreButton :loading="isLoadingMore" @load-more="loadMore" />
    </div>

    <ResetPasswordSheet
      v-if="resetPasswordUser"
      v-model:open="showResetPasswordSheet"
      :user-id="resetPasswordUser.id"
      :call-sign="resetPasswordLabel"
    />
  </AppLayout>
</template>
