<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { UserPlus, X } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { EmptyState, FormField, FormSheet, SearchInput } from '@/components/shared'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { UserAvatar } from '@/components/ui/user-avatar'
import { useAsyncStaleGuard } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { formatCallSign } from '@/lib/formatters'

interface Props {
  open: boolean
  branchId: string
}

interface Operator {
  id: string
  callSign?: string
  prefix?: string
  suffix?: string
  fullName?: string
  user?: {
    id: string
    email: string
    fullName?: string
    picture?: string
  } | null
}

interface PaginatedResponse<T> {
  data: T[]
  total: number
}

interface SearchResult {
  operatorId: string
  callSign?: string
  prefix?: string
  suffix?: string
  email?: string
  fullName?: string
  picture?: string
  hasUser: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{
  'update:open': [value: boolean]
  'added': []
}>()

const { t } = useI18n()

const operatorSearchGuard = useAsyncStaleGuard()

const searchQuery = ref('')
const searchResults = ref<SearchResult[]>([])
const isSearching = ref(false)
const selected = ref<SearchResult | null>(null)
const selectedRole = ref('volunteer')
const isAdding = ref(false)

const displayName = computed(() => {
  if (!selected.value) return ''
  if (selected.value.callSign) {
    return formatCallSign({
      callSign: selected.value.callSign,
      prefix: selected.value.prefix,
      suffix: selected.value.suffix
    })
  }
  return selected.value.fullName || selected.value.email || ''
})

let searchTimeout: ReturnType<typeof setTimeout> | null = null

const searchOperators = async () => {
  if (!searchQuery.value.trim()) {
    operatorSearchGuard.beginReplace()
    searchResults.value = []
    isSearching.value = false
    return
  }

  const token = operatorSearchGuard.beginReplace()
  isSearching.value = true
  try {
    const response = await api.get<PaginatedResponse<Operator>>(
      `/operator?search=${encodeURIComponent(searchQuery.value)}`
    )
    if (!operatorSearchGuard.isCurrent(token)) {
      return
    }
    searchResults.value = (response.data || []).map((op) => ({
      operatorId: op.id,
      callSign: op.callSign,
      prefix: op.prefix,
      suffix: op.suffix,
      email: op.user?.email,
      fullName: op.user?.fullName || op.fullName || '',
      picture: op.user?.picture,
      hasUser: !!op.user?.id
    }))
  } catch (error) {
    if (!operatorSearchGuard.isCurrent(token)) {
      return
    }
    console.error('Search failed:', error)
    searchResults.value = []
  } finally {
    if (operatorSearchGuard.isCurrent(token)) {
      isSearching.value = false
    }
  }
}

watch(searchQuery, () => {
  if (searchTimeout) {
    clearTimeout(searchTimeout)
  }
  searchTimeout = setTimeout(() => {
    searchOperators()
  }, 300)
})

const selectResult = (result: SearchResult) => {
  selected.value = result
  searchQuery.value = ''
  searchResults.value = []
}

const handleAdd = async () => {
  if (!selected.value || isAdding.value) return

  isAdding.value = true
  try {
    await api.post(`/branches/${props.branchId}/members/add`, {
      operatorId: selected.value.operatorId,
      role: selectedRole.value
    })
    toast.success(t('branches.memberAdded'))
    emit('added')
    emit('update:open', false)
    resetForm()
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
  } finally {
    isAdding.value = false
  }
}

const resetForm = () => {
  searchQuery.value = ''
  searchResults.value = []
  selected.value = null
  selectedRole.value = 'volunteer'
}

const handleOpenChange = (open: boolean) => {
  emit('update:open', open)
  if (!open) {
    resetForm()
  }
}
</script>

<template>
  <FormSheet
    :open="open"
    :title="t('branches.addMember')"
    :description="t('branches.addMemberDescription')"
    :submitting="isAdding"
    :submit-disabled="!selected"
    @update:open="handleOpenChange"
    @submit="handleAdd"
  >
    <div v-if="!selected" class="space-y-4">
      <FormField group :label="t('branches.searchOperator')">
        <SearchInput v-model="searchQuery" :placeholder="t('branches.searchOperatorPlaceholder')" />
      </FormField>

      <div v-if="isSearching" class="space-y-2">
        <div v-for="i in 3" :key="i" class="p-3 rounded-lg border animate-pulse">
          <div class="flex items-center gap-3">
            <div class="h-10 w-10 rounded-full bg-muted" />
            <div class="flex-1 space-y-2">
              <div class="h-4 w-32 bg-muted rounded" />
              <div class="h-3 w-24 bg-muted rounded" />
            </div>
          </div>
        </div>
      </div>

      <div v-else-if="searchResults.length > 0" class="space-y-2 max-h-64 overflow-y-auto">
        <button
          v-for="result in searchResults"
          :key="result.operatorId"
          type="button"
          class="w-full p-3 rounded-lg border border-border/50 hover:border-border hover:bg-muted/30 transition-all text-left"
          @click="selectResult(result)"
        >
          <div class="flex items-center gap-3">
            <UserAvatar :picture="result.picture" class="h-10 w-10" />
            <div class="flex-1 min-w-0">
              <p class="font-medium truncate">
                {{
                  result.callSign
                    ? formatCallSign({
                        callSign: result.callSign,
                        prefix: result.prefix,
                        suffix: result.suffix
                      })
                    : result.fullName || t('common.unknown')
                }}
              </p>
              <p v-if="result.email" class="text-sm text-muted-foreground truncate">{{ result.email }}</p>
              <p v-else class="text-xs text-muted-foreground">{{ t('operators.noPortalAccount') }}</p>
            </div>
          </div>
        </button>
      </div>

      <EmptyState
        v-else-if="searchQuery && !isSearching"
        compact
        class="py-4"
        :message="t('operators.noResults')"
      />
    </div>

    <div v-else class="space-y-4">
      <div class="p-4 rounded-lg border bg-muted/20">
        <div class="flex items-center gap-3 mb-4">
          <UserAvatar :picture="selected.picture" class="h-12 w-12" />
          <div class="flex-1 min-w-0">
            <p class="font-medium truncate">{{ displayName }}</p>
            <p v-if="selected.email" class="text-sm text-muted-foreground truncate">{{ selected.email }}</p>
            <p v-else class="text-xs text-muted-foreground">{{ t('operators.noPortalAccount') }}</p>
          </div>
        </div>

        <Button type="button" variant="outline" size="sm" class="w-full" @click="selected = null">
          {{ t('common.change') }}
        </Button>
      </div>

      <FormField v-slot="{ field }" :label="t('branches.role')">
        <Select v-model="selectedRole">
          <SelectTrigger v-bind="field">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="volunteer">{{ t('roles.volunteer') }}</SelectItem>
            <SelectItem value="member">{{ t('roles.member') }}</SelectItem>
            <SelectItem value="admin">{{ t('roles.admin') }}</SelectItem>
            <SelectItem value="president">{{ t('roles.president') }}</SelectItem>
          </SelectContent>
        </Select>
      </FormField>
    </div>

    <template #footer="{ cancel, submitting }">
      <Button type="button" variant="outline" class="trac-sheet-btn" :disabled="submitting" @click="cancel">
        <X class="h-4 w-4 mr-2" />
        {{ t('common.cancel') }}
      </Button>
      <Button type="submit" variant="outline" class="trac-sheet-btn" :disabled="!selected || submitting">
        <UserPlus class="h-4 w-4 mr-2" />
        {{ t('common.add') }}
      </Button>
    </template>
  </FormSheet>
</template>
