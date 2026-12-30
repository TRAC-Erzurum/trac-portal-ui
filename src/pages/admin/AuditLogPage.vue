<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useDebounceFn } from '@vueuse/core'
import { toast } from 'vue-sonner'
import AppLayout from '@/components/layout/AppLayout.vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DetailSheet, EmptyState, FormField, ListRow, ListRowSkeleton, ListToolbar, LoadMoreButton } from '@/components/shared'
import { EMPTY_VALUE, isCalendarDay, useAsyncStaleGuard, useConfirm, useListQuery } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { multiValues, type FilterOption, type ListFilter } from '@/lib/filters'
import type { AuditLogListResponse, AuditLogRecord, AuditLogSettings } from '@/types/audit-log'

const PAGE_SIZE = 50
const MIN_DAYS = 30
const MAX_DAYS = 730

interface UserSearchResponse {
  data: { id: string; fullName: string; operator: { callSign: string } | null }[]
}

const { t, te } = useI18n()
const confirm = useConfirm()

const query = useListQuery({ actorUserId: '', action: '', from: '', to: '', success: '' }, {
  allowed: { from: isCalendarDay, to: isCalendarDay, success: ['', 'true', 'false'] },
})
const { state } = query

const items = ref<AuditLogRecord[]>([])
const nextCursor = ref<string | null>(null)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const loadFailed = ref(false)
const loadMoreFailed = ref(false)
const selected = ref<AuditLogRecord | null>(null)
const listGuard = useAsyncStaleGuard()

async function fetchRecords(append = false) {
  const token = append ? listGuard.beginAppend() : listGuard.beginReplace()
  loadMoreFailed.value = false
  if (append) {
    isLoadingMore.value = true
  } else {
    isLoading.value = true
    loadFailed.value = false
  }

  try {
    const { action, ...rest } = query.applied.value
    const params = new URLSearchParams({ limit: String(PAGE_SIZE) })
    Object.entries(rest).forEach(([key, value]) => { if (value) params.set(key, value) })
    multiValues(action).forEach((value) => params.append('action', value))
    if (append && nextCursor.value) params.set('cursor', nextCursor.value)

    const response = await api.get<AuditLogListResponse>(`/audit-logs?${params.toString()}`)
    if (!listGuard.isCurrent(token)) return

    items.value = append ? [...items.value, ...response.items] : response.items
    nextCursor.value = response.nextCursor
  } catch (e) {
    if (!listGuard.isCurrent(token)) return
    if (append) {
      loadMoreFailed.value = true
      toast.error(translateError((e as ApiError).message))
    } else {
      items.value = []
      nextCursor.value = null
      loadFailed.value = true
    }
  } finally {
    if (listGuard.isCurrent(token)) {
      isLoading.value = false
      isLoadingMore.value = false
    }
  }
}

// Filter options

const actionKeys = ref<string[]>([])
const userOptions = ref<FilterOption[]>([])
/** The picked user stays listed (and named) while the search shows others. */
const pickedUser = ref<FilterOption | null>(null)
const userGuard = useAsyncStaleGuard()

async function searchUsers(search: string) {
  const token = userGuard.beginReplace()
  try {
    const params = new URLSearchParams({ limit: '10', offset: '0' })
    if (search.trim()) params.set('search', search.trim())
    const response = await api.get<UserSearchResponse>(`/user/admin/list?${params.toString()}`)
    if (!userGuard.isCurrent(token)) return
    userOptions.value = response.data.map((user) => ({
      value: user.id,
      label: [user.operator?.callSign, user.fullName].filter(Boolean).join(' · '),
    }))
  } catch {
    if (userGuard.isCurrent(token)) userOptions.value = []
  }
}

const debouncedSearchUsers = useDebounceFn(searchUsers, 300)

watch(() => state.actorUserId, (id) => {
  pickedUser.value = userOptions.value.find((option) => option.value === id) ?? null
})

const userFilterOptions = computed<FilterOption[]>(() => {
  const id = state.actorUserId
  const options = [{ value: '', label: t('list.all') }, ...userOptions.value]
  if (!id || options.some((option) => option.value === id)) return options
  // Opened from a link: the name comes from the loaded records.
  const actor = items.value.find((item) => item.actor.userId === id)?.actor
  const label = pickedUser.value?.label ?? (actor ? actorLabel(actor) : id)
  return [...options, { value: id, label }]
})

async function fetchActions() {
  try {
    actionKeys.value = await api.get<string[]>('/audit-logs/actions')
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  }
}

const filters = computed<ListFilter[]>(() => [
  {
    key: 'actorUserId',
    label: t('auditLog.filter.user'),
    value: state.actorUserId,
    options: userFilterOptions.value,
    onSearch: debouncedSearchUsers,
  },
  {
    key: 'action',
    type: 'multi',
    label: t('auditLog.filter.action'),
    value: state.action,
    collapses: true,
    options: [
      { value: '', label: t('list.all') },
      ...actionKeys.value.map((value) => ({ value, label: actionLabel(value) })),
    ],
  },
  { key: 'date', type: 'date-range', label: t('auditLog.filter.date'), from: state.from, to: state.to },
  {
    key: 'success',
    label: t('auditLog.filter.result'),
    value: state.success,
    collapses: true,
    options: [
      { value: '', label: t('list.all') },
      { value: 'true', label: t('auditLog.success') },
      { value: 'false', label: t('auditLog.failure') },
    ],
  },
])

// Display

const timeFormat = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

/** `dd.MM.yyyy HH:mm:ss` in Europe/Istanbul, in every UI language. */
function time(value: string): string {
  return timeFormat.format(new Date(value))
}

/** Unknown action (no label yet): `equipmentCategory.create` → "Equipment category · create". */
function actionLabel(action: string): string {
  const key = `auditLog.actions.${action}`
  if (te(key)) return t(key)
  const readable = action.replace(/([a-z])([A-Z])/g, '$1 $2').replace('.', ' · ').toLowerCase()
  return readable.charAt(0).toUpperCase() + readable.slice(1)
}

function actorLabel(actor: AuditLogRecord['actor']): string {
  if (!actor.userId) return t('auditLog.deletedUser')
  return [actor.callSign, actor.name].filter(Boolean).join(' · ') || EMPTY_VALUE
}

/** Detail page of an action's resource, and the target key that holds the id it opens with. */
const TARGET_PAGES: Record<string, { path: string; idKey: string } | undefined> = {
  net: { path: '/nets', idKey: 'id' },
  attendee: { path: '/nets', idKey: 'netId' },
  operator: { path: '/operators', idKey: 'id' },
  branch: { path: '/branches', idKey: 'id' },
  membership: { path: '/branches', idKey: 'branchId' },
  disaster: { path: '/disasters', idKey: 'id' },
  contestManagement: { path: '/contests', idKey: 'id' },
  feedbackAdmin: { path: '/admin/feedback', idKey: 'id' },
}

function text(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  return value === '' ? null : String(value)
}

/** The target's label, else its id, else the raw key: value pairs. */
function targetLabel(target: AuditLogRecord['target']): string {
  const shown = text(target.label) ?? text(target.id)
  if (shown) return shown
  return Object.entries(target).map(([key, value]) => `${key}: ${value}`).join(', ') || EMPTY_VALUE
}

/** Path of the target's detail page, or null when the resource has none. */
function targetPath(item: AuditLogRecord): string | null {
  const page = TARGET_PAGES[item.action.split('.')[0] ?? '']
  const id = page ? text(item.target[page.idKey]) : null
  return page && id ? `${page.path}/${encodeURIComponent(id)}` : null
}

function resultLabel(item: AuditLogRecord): string {
  return `${t(item.success ? 'auditLog.success' : 'auditLog.failure')} · ${item.statusCode}`
}

function roleLabel(role: string): string {
  const key = `roles.${role}`
  return te(key) ? t(key) : role
}

const details = computed(() => {
  const item = selected.value
  if (!item) return []
  return [
    { key: 'time', value: time(item.createdAt) },
    { key: 'actor', value: actorLabel(item.actor) },
    { key: 'role', value: item.actor.role ? roleLabel(item.actor.role) : EMPTY_VALUE },
    { key: 'action', value: actionLabel(item.action) },
    { key: 'target', value: targetLabel(item.target), to: targetPath(item) },
    { key: 'result', value: resultLabel(item) },
    { key: 'ip', value: item.ip ?? EMPTY_VALUE },
    { key: 'request', value: `${item.method} ${item.route}` },
    { key: 'userAgent', value: item.userAgent ?? EMPTY_VALUE },
  ]
})

// Retention

const retentionDays = ref<number | null>(null)
const retentionInput = ref<string | number>('')
const retentionError = ref('')
const isSavingRetention = ref(false)

async function fetchSettings() {
  try {
    const settings = await api.get<AuditLogSettings>('/audit-logs/settings')
    retentionDays.value = settings.retentionDays
    retentionInput.value = settings.retentionDays
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  }
}

async function saveRetention() {
  const days = Number(retentionInput.value)
  if (retentionDays.value === null || isSavingRetention.value) return
  if (!Number.isInteger(days) || days < MIN_DAYS || days > MAX_DAYS) {
    retentionError.value = t('auditLog.retention.range')
    return
  }
  retentionError.value = ''
  if (
    days < retentionDays.value &&
    !(await confirm({
      title: t('auditLog.retention.confirmTitle'),
      description: t('auditLog.retention.help'),
      confirmLabel: t('common.save'),
      destructive: true,
    }))
  ) return

  isSavingRetention.value = true
  try {
    const settings = await api.put<AuditLogSettings>('/audit-logs/settings', { retentionDays: days })
    retentionDays.value = settings.retentionDays
    retentionInput.value = settings.retentionDays
    toast.success(t('auditLog.retention.saved'))
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isSavingRetention.value = false
  }
}

watch(query.params, () => {
  fetchRecords()
})

onMounted(() => {
  fetchRecords()
  fetchActions()
  fetchSettings()
  searchUsers('')
})
</script>

<template>
  <AppLayout :title="t('nav.auditLog')">
    <div class="space-y-4">
      <form class="max-w-md" novalidate @submit.prevent="saveRetention">
        <FormField
          :label="`${t('auditLog.retention.label')} (${t('auditLog.retention.unit')})`"
          :error="retentionError"
        >
          <template #default="{ field }">
            <div class="flex items-center gap-2">
              <Input
                v-bind="field"
                v-model="retentionInput"
                type="number"
                inputmode="numeric"
                :min="MIN_DAYS"
                :max="MAX_DAYS"
                step="1"
                :disabled="retentionDays === null"
                class="w-28"
              />
              <Button
                type="submit"
                variant="outline"
                :loading="isSavingRetention"
                :disabled="retentionDays === null || Number(retentionInput) === retentionDays"
              >
                {{ t('common.save') }}
              </Button>
            </div>
          </template>
        </FormField>
      </form>

      <ListToolbar :filters="filters" :sheet-close-label="t('auditLog.close')" @change="query.set" />

      <div v-if="isLoading" aria-busy="true">
        <ListRowSkeleton :count="6" />
      </div>

      <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchRecords()" />

      <EmptyState v-else-if="items.length === 0" :message="t('auditLog.empty')" />

      <div v-else>
        <ListRow
          v-for="item in items"
          :key="item.id"
          :title="actionLabel(item.action)"
          :subtitle="`${time(item.createdAt)} · ${actorLabel(item.actor)}`"
          :fields="[{ label: t('auditLog.field.ip'), value: item.ip ?? EMPTY_VALUE }]"
          :status="[{ label: resultLabel(item), tone: item.success ? 'success' : 'danger' }]"
          clickable
          @select="selected = item"
        >
          <template #meta>
            <p v-if="targetLabel(item.target) !== EMPTY_VALUE" class="truncate text-sm">
              <RouterLink
                v-if="targetPath(item)"
                :to="targetPath(item)!"
                class="relative z-10 text-primary hover:underline"
              >{{ targetLabel(item.target) }}</RouterLink>
              <span v-else>{{ targetLabel(item.target) }}</span>
            </p>
          </template>
        </ListRow>
      </div>

      <div v-if="nextCursor && !isLoading" class="pt-4 pb-16 lg:pb-0">
        <LoadMoreButton :loading="isLoadingMore" :failed="loadMoreFailed" @load-more="fetchRecords(true)" />
      </div>

      <DetailSheet
        :open="!!selected"
        :title="t('auditLog.detailTitle')"
        @update:open="(open: boolean) => { if (!open) selected = null }"
      >
        <dl class="space-y-3">
          <div v-for="detail in details" :key="detail.key">
            <dt class="text-xs tracking-wide text-muted-foreground uppercase">{{ t(`auditLog.field.${detail.key}`) }}</dt>
            <dd class="text-sm wrap-anywhere">
              <RouterLink v-if="detail.to" :to="detail.to" class="text-primary hover:underline" @click="selected = null">{{ detail.value }}</RouterLink>
              <template v-else>{{ detail.value }}</template>
            </dd>
          </div>
        </dl>
      </DetailSheet>
    </div>
  </AppLayout>
</template>
