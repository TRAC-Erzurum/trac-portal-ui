<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Key } from 'lucide-vue-next'
import AppLayout from '@/components/layout/AppLayout.vue'
import ResetPasswordSheet from '@/components/admin/ResetPasswordSheet.vue'
import { EmptyState, IconButton, LoadMoreButton } from '@/components/shared'
import { useAsyncStaleGuard } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { ListCountLine, ListRow, ListRowSkeleton, ListToolbar } from '@/components/shared'
import { useListQuery } from '@/composables'
import type { Facets } from '@/types/facets'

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
  facets?: Facets
}

const { t } = useI18n()

const users = ref<UserListItem[]>([])
const total = ref(0)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const loadFailed = ref(false)
const query = useListQuery({ search: '', hasOperator: '', sort: 'newest' }, {
  allowed: { hasOperator: ['', 'true', 'false'], sort: ['newest', 'name'] },
})
const { state } = query
const facets = ref<Facets>({})
const offset = ref(0)
const pageSize = 24
const hasMore = ref(false)

const resetPasswordUser = ref<UserListItem | null>(null)
const showResetPasswordSheet = ref(false)

const usersListGuard = useAsyncStaleGuard()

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
    Object.entries(query.applied.value).forEach(([key, value]) => { if (value) params.set(key, value) })

    const response = await api.get<UsersListResponse>(`/user/admin/list?${params.toString()}`)

    if (!usersListGuard.isCurrent(token)) return

    if (append) {
      users.value = [...users.value, ...response.data]
    } else {
      users.value = response.data
    }

    total.value = response.total
    if (!append) facets.value = response.facets ?? {}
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

function handleQueryChange() {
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

watch(query.params, handleQueryChange)

onMounted(() => {
  fetchUsers()
})

const operatorOptions = computed(() => [
  { value: 'true', label: t('userManagement.operatorWith'), count: facets.value.hasOperator?.find((f) => f.value === 'true')?.count },
  { value: 'false', label: t('userManagement.operatorWithout'), count: facets.value.hasOperator?.find((f) => f.value === 'false')?.count },
])
const sortOptions = computed(() => [
  { value: 'newest', label: t('list.p7.sort.newest') },
  { value: 'name', label: t('list.p7.sort.name') },
])
</script>

<template>
  <AppLayout :title="t('nav.userManagement')">
    <ListToolbar v-model:search="state.search" :search-placeholder="t('userManagement.searchPlaceholder')" :total="total" :entity="t('list.p7.users')" :filters="[{ key: 'hasOperator', label: t('userManagement.operatorFilter'), value: state.hasOperator, options: operatorOptions, defaultValue: '' }]" @change="(v) => { query.set(v); offset = 0 }" />
    <ListCountLine :total="total" :shown="users.length" :entity="t('list.p7.users')" :sort="state.sort" :sort-options="sortOptions" @change="(v) => { query.set(v); offset = 0 }" />

    <div v-if="isLoading" class="space-y-3">
      <ListRowSkeleton :count="6" />
    </div>

    <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchUsers()" />
    <EmptyState v-else-if="users.length === 0" :message="t('userManagement.empty')" />

    <div v-else>
      <ListRow
        v-for="user in users"
        :key="user.id"
        :title="user.fullName || user.email"
        :subtitle="user.email"
        :fields="[{ label: t('list.p7.operator'), value: user.operator?.callSign || '—', priority: 1 }, { label: t('list.p7.role'), value: roleLabel(user.role), priority: 2 }]"
      >
        <template #actions>
          <IconButton variant="outline" :label="t('admin.resetPassword')" @click="openResetPassword(user)">
            <Key class="size-4" />
          </IconButton>
        </template>
      </ListRow>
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
