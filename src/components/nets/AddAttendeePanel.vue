<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Check, Plus, Search, X } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { CallSignInput } from '@/components/ui/call-sign-input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { EmptyState, FormField, IconButton, LocationField, StatusBadge } from '@/components/shared'
import { UserAvatar } from '@/components/ui/user-avatar'
import { api } from '@/lib/api'
import { isValidCallSignFormat } from '@/lib/callsign'
import { debounce } from '@/lib/utils'
import { useQthData } from '@/composables/useQthData'
import { useAsyncStaleGuard, useConfirm } from '@/composables'
import { DEFAULT_COUNTRY, emptyLocation, toLocationPayload, type LocationValue } from '@/types/location'

interface Operator {
  id: string
  callSign: string
  prefix?: string
  suffix?: string
  fullName?: string
  country?: string
  city?: string
  district?: string
  isBranchMember?: boolean
  matchedFormerCallSign?: string
  user?: {
    fullName?: string
    picture?: string | null
  }
}

interface Attendee {
  id: string
  callSign: string
}

interface SelectedEntry {
  callSign: string
  name: string
  location: LocationValue
  operatorId: string | null
  isNew: boolean
  readability: string
  signalStrength: string
  picture?: string | null
}

type SuggestionItem =
  | { type: 'former'; operator: Operator }
  | { type: 'enabled'; operator: Operator }
  | { type: 'disabled'; operator: Operator }
  | { type: 'create' }

interface Props {
  netId: string
  attendees: Attendee[]
  priorityBranchId?: string | null
  /** Net date (YYYY-MM-DD, Europe/Istanbul) used to resolve former call signs. */
  netDate?: string | null
}

const props = withDefaults(defineProps<Props>(), { priorityBranchId: null, netDate: null })

const emit = defineEmits<{
  attendeeAdded: []
}>()

const { t } = useI18n()
const { countries, citiesData, loadCountries, loadCities } = useQthData()
const operatorSearchGuard = useAsyncStaleGuard()
const confirm = useConfirm()

const searchQuery = ref('')
const suggestions = ref<Operator[]>([])
const isSearching = ref(false)
const selectedIndex = ref(0)
const isSubmitting = ref(false)
const showSuggestions = ref(false)
const selectedEntry = ref<SelectedEntry | null>(null)

const searchContainerRef = ref<HTMLDivElement | null>(null)
const entryPanelRef = ref<HTMLDivElement | null>(null)
// The suggested operator, until the country and city lists can vet its location.
const unvettedOperator = ref<Operator | null>(null)

const nextAttendeeOrder = computed(() => props.attendees.length + 1)

const hasPendingEntry = computed(() => (!!selectedEntry.value || !!searchQuery.value.trim()) && !isSubmitting.value)

const existingCallSigns = computed(() => 
  new Set(props.attendees.map(a => (a.callSign || '').trim().toUpperCase()))
)

const enabledSuggestions = computed(() =>
  suggestions.value.filter(op => !existingCallSigns.value.has((op.callSign || '').trim().toUpperCase()))
)

const disabledSuggestions = computed(() =>
  suggestions.value.filter(op => existingCallSigns.value.has((op.callSign || '').trim().toUpperCase()))
)

const canAddNew = computed(() => {
  const q = (searchQuery.value || '').trim()
  if (q.length < 2) return false
  const searchUpper = q.toUpperCase()
  const existsInSuggestions = suggestions.value.some(
    op => (op.callSign || '').trim().toUpperCase() === searchUpper
  )
  return !existsInSuggestions
})

const suggestionItems = computed<SuggestionItem[]>(() => {
  // "Did you mean" items first, then the other enabled operators.
  const items: SuggestionItem[] = [...enabledSuggestions.value]
    .sort((a, b) => Number(!!b.matchedFormerCallSign) - Number(!!a.matchedFormerCallSign))
    .map((operator): SuggestionItem =>
      operator.matchedFormerCallSign ? { type: 'former', operator } : { type: 'enabled', operator }
    )
  items.push(
    ...disabledSuggestions.value.map((operator) => ({
      type: 'disabled' as const,
      operator
    }))
  )
  if (canAddNew.value) items.push({ type: 'create' })
  return items
})

const formatOperatorCallSign = (op: Operator) => {
  const parts = [op.prefix, op.callSign, op.suffix].filter(Boolean)
  return parts.join('/')
}

const searchOperators = debounce(async (query: string) => {
  const q = (query || '').trim()
  if (q.length < 2) {
    suggestions.value = []
    return
  }
  const params = new URLSearchParams({ q, sortBy: 'attended', limit: '10' })
  if (props.priorityBranchId) params.set('priorityBranchId', props.priorityBranchId)
  if (props.netDate) params.set('date', props.netDate)
  const token = operatorSearchGuard.beginReplace()
  isSearching.value = true
  try {
    const results = await api.get<Operator[]>(`/operator/search?${params.toString()}`)
    if (!operatorSearchGuard.isCurrent(token)) {
      return
    }
    suggestions.value = results
    selectedIndex.value = 0
  } catch (error) {
    if (!operatorSearchGuard.isCurrent(token)) {
      return
    }
    suggestions.value = []
  } finally {
    if (operatorSearchGuard.isCurrent(token)) {
      isSearching.value = false
    }
  }
}, 300)

watch(searchQuery, (val) => {
  if (selectedEntry.value) return
  
  if (val.length >= 2) {
    showSuggestions.value = true
    searchOperators(val)
  } else {
    showSuggestions.value = false
    suggestions.value = []
  }
})

watch(suggestionItems, (items) => {
  if (!items.length) {
    selectedIndex.value = 0
    return
  }
  if (selectedIndex.value >= items.length) {
    selectedIndex.value = items.length - 1
  }
})

const sameName = (a: string, b: string) => {
  const key = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr')
  return key(a) === key(b)
}

/** The operator's location in canonical spelling, without what the strict fields cannot hold. */
const toSelectableLocation = (op: Operator): LocationValue => {
  const countryName = op.country?.trim() || DEFAULT_COUNTRY
  const country = countries.value.find(c => sameName(c.name, countryName))?.name
  if (!country) return emptyLocation()
  const city = op.city?.trim() ?? ''
  const district = op.district?.trim() ?? ''
  if (country !== DEFAULT_COUNTRY) return { ...emptyLocation(), country, city, district }
  const province = citiesData.value.find(c => sameName(c.name, city))
  if (!province) return emptyLocation()
  return {
    ...emptyLocation(),
    city: province.name,
    district: province.districts.find(d => sameName(d.name, district))?.name ?? ''
  }
}

watch([unvettedOperator, countries, citiesData], () => {
  const op = unvettedOperator.value
  if (!op || !selectedEntry.value || !countries.value.length || !citiesData.value.length) return
  selectedEntry.value.location = toSelectableLocation(op)
  unvettedOperator.value = null
})

const onLocationChange = (location: LocationValue) => {
  if (!selectedEntry.value) return
  unvettedOperator.value = null
  selectedEntry.value.location = location
}

const selectOperatorFromSuggestion = (op: Operator) => {
  selectedEntry.value = {
    callSign: (op.callSign || '').trim(),
    name: (op.fullName || op.user?.fullName || '').trim(),
    location: emptyLocation(),
    operatorId: op.id,
    isNew: false,
    readability: '5',
    signalStrength: '9',
    picture: op.user?.picture || null
  }
  unvettedOperator.value = op
  showSuggestions.value = false
}

const createNewEntry = () => {
  selectedEntry.value = {
    callSign: searchQuery.value.trim().toUpperCase(),
    name: '',
    location: emptyLocation(),
    operatorId: null,
    isNew: true,
    readability: '5',
    signalStrength: '9',
    picture: null
  }
  unvettedOperator.value = null
  showSuggestions.value = false
  
  nextTick(() => {
    const nameInput = entryPanelRef.value?.querySelector('[data-name-input] input') as HTMLElement
    nameInput?.focus()
  })
}

const clearEntry = () => {
  selectedEntry.value = null
  unvettedOperator.value = null
  focusSearchInput()
}

const focusSearchInput = () => {
  setTimeout(() => {
    const input = searchContainerRef.value?.querySelector('input') as HTMLInputElement
    if (input) {
      input.focus()
    }
  }, 50)
}

const callSignError = ref('')
watch(selectedEntry, () => { callSignError.value = '' })

const submitEntry = async () => {
  if (!selectedEntry.value || isSubmitting.value) return

  const callSign = selectedEntry.value.callSign.trim()
  if (!isValidCallSignFormat(callSign, { allowSlashes: true })) {
    callSignError.value = t('error.callSignInvalid')
    return
  }

  const { country, city, district } = toLocationPayload(selectedEntry.value.location)

  isSubmitting.value = true
  try {
    await api.post(`/net/${props.netId}/attendee`, {
      callSign,
      name: (selectedEntry.value.name || '').trim() || undefined,
      country: country ?? undefined,
      city: city ?? undefined,
      district: district ?? undefined,
      readability: parseInt(selectedEntry.value.readability),
      signalStrength: parseInt(selectedEntry.value.signalStrength),
      operatorId: selectedEntry.value.operatorId || undefined
    })
    
    toast.success(t('netDetail.attendeeAdded'))
    selectedEntry.value = null
    unvettedOperator.value = null
    searchQuery.value = ''
    suggestions.value = []
    emit('attendeeAdded')
    focusSearchInput()
  } catch (error) {
    // Error handled by api wrapper
  } finally {
    isSubmitting.value = false
  }
}

// Submit after the click has bubbled, so a combobox has committed its typed text first.
const submitOnClick = () => setTimeout(submitEntry)

const handleSearchKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    if (searchQuery.value) {
      searchQuery.value = ''
      suggestions.value = []
      showSuggestions.value = false
    }
    return
  }

  if (!showSuggestions.value) return

  const totalItems = suggestionItems.value.length
  if (totalItems === 0) return

  if (e.key === 'ArrowDown') {
    e.preventDefault()
    selectedIndex.value = (selectedIndex.value + 1) % totalItems
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    selectedIndex.value = selectedIndex.value === 0 ? totalItems - 1 : selectedIndex.value - 1
  } else if (e.key === 'Enter') {
    e.preventDefault()
    const item = suggestionItems.value[selectedIndex.value]
    if (!item) return
    if (item.type === 'enabled' || item.type === 'former') {
      selectOperatorFromSuggestion(item.operator)
    } else if (item.type === 'create') {
      createNewEntry()
    }
  }
}

const isComboboxInput = (target: EventTarget | null) =>
  target instanceof HTMLInputElement && target.getAttribute('role') === 'combobox'

// The location before a key press, to tell whether a combobox's Enter chose anything.
let locationAtKeydown: LocationValue | undefined
const rememberLocation = () => {
  locationAtKeydown = selectedEntry.value?.location
}

const handleEntryKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    clearEntry()
  } else if (e.key === 'Enter' && !e.shiftKey) {
    // When a select or combobox dropdown is open, let it handle Enter (select option)
    const target = e.target as HTMLElement
    if (target.closest('[data-slot="select-content"]') || target.closest('[role="listbox"]')) return
    // Text that matches no location option is rejected; do not add the attendee without it.
    if (isComboboxInput(target) && e.defaultPrevented && selectedEntry.value?.location === locationAtKeydown) return
    e.preventDefault()
    submitEntry()
  }
}

const handleClickOutside = (e: MouseEvent) => {
  const target = e.target as Node
  if (searchContainerRef.value && !searchContainerRef.value.contains(target)) {
    showSuggestions.value = false
  }
}

// The browser only accepts its native prompt here; a custom dialog cannot block unloading.
const handleBeforeUnload = (event: BeforeUnloadEvent) => {
  if (!hasPendingEntry.value) return

  event.preventDefault()
  event.returnValue = ''
}

// The router waits for the promise, so the page stays until the user has answered.
onBeforeRouteLeave(() => {
  if (!hasPendingEntry.value) return true
  return confirm({ description: t('netDetail.leaveAddAttendeeConfirm'), confirmLabel: t('common.leave') })
})

const handleGlobalEntryHotkeys = (e: KeyboardEvent) => {
  if (!selectedEntry.value) return

  // A confirmation is open: Escape and Enter answer it and must not clear or submit the entry.
  if (document.querySelector('[role="alertdialog"]')) return

  // Skip if any select/combobox dropdown is open
  const dropdownOpen = document.querySelector('[data-slot="select-content"]') || document.querySelector('[role="listbox"]')
  if (dropdownOpen) return
  // A combobox handles its own Enter first; handleEntryKeyDown then decides.
  if (e.key === 'Enter' && isComboboxInput(e.target)) return

  if (e.key === 'Escape') {
    e.preventDefault()
    clearEntry()
  } else if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    submitEntry()
  }
}

onMounted(() => {
  loadCountries()
  loadCities()
  document.addEventListener('click', handleClickOutside)
  document.addEventListener('keydown', handleGlobalEntryHotkeys, true)
  window.addEventListener('beforeunload', handleBeforeUnload)
  focusSearchInput()
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('keydown', handleGlobalEntryHotkeys, true)
  window.removeEventListener('beforeunload', handleBeforeUnload)
})
</script>

<template>
  <div class="mb-6 p-4 rounded-lg border border-primary/30 bg-primary/5">
    <div v-if="!selectedEntry" class="space-y-3">
      <div ref="searchContainerRef" class="relative space-y-2">
        <FormField
          v-slot="{ field }"
          class="flex items-center gap-3 space-y-0"
          label-class="shrink-0 text-sm font-semibold whitespace-nowrap"
          :label="t('netDetail.addAttendeeOrderLabel', { order: nextAttendeeOrder })"
        >
          <div class="relative flex-1">
            <Search class="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground z-10 pointer-events-none" />
            <CallSignInput
              v-bind="field"
              v-model="searchQuery"
              :placeholder="t('netDetail.searchOperator')"
              class="pl-9 pr-9"
              @keydown="handleSearchKeyDown"
              @focus="showSuggestions = searchQuery.length >= 2 && !selectedEntry"
            />
            <IconButton
              v-if="searchQuery"
              :label="t('common.clear')"
              size="icon-xs"
              class="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground z-10"
              @click="searchQuery = ''"
            >
              <X class="size-4" />
            </IconButton>
          </div>
        </FormField>
        <div
          v-if="showSuggestions && searchQuery.length >= 2 && (suggestions.length > 0 || canAddNew || isSearching)"
          class="absolute left-0 right-0 top-full mt-1 bg-background border rounded-lg shadow-md z-50 max-h-64 overflow-y-auto"
        >
          <div v-if="isSearching" class="p-3">
            <Skeleton class="h-4 w-40" />
          </div>
          
          <template v-else>
            <template v-if="suggestionItems.length">
              <div
                v-for="(item, index) in suggestionItems"
                :key="item.type === 'create' ? 'create' : `${item.type}-${item.operator.id}`"
              >
                <button
                  v-if="item.type === 'enabled' || item.type === 'former'"
                  type="button"
                  @click="selectOperatorFromSuggestion(item.operator)"
                  class="w-full flex items-center gap-3 p-3 text-left transition-colors"
                  :class="{
                    'bg-primary/10': selectedIndex === index,
                    'hover:bg-muted/50': selectedIndex !== index
                  }"
                >
                  <div class="flex-1 min-w-0">
                    <div class="font-semibold flex items-center gap-2">
                      {{ item.type === 'former' ? t('operators.didYouMean', { callSign: item.operator.callSign }) : formatOperatorCallSign(item.operator) }}
                      <StatusBadge v-if="item.operator.isBranchMember" tone="primary" :title="t('netDetail.branchMemberTooltip')">
                        {{ t('netDetail.branchMember') }}
                      </StatusBadge>
                    </div>
                    <div class="text-sm text-muted-foreground truncate">
                      {{ item.operator.fullName || item.operator.user?.fullName || '-' }}
                      <span v-if="item.operator.city"> · {{ item.operator.city }}</span>
                    </div>
                  </div>
                </button>

                <div
                  v-else-if="item.type === 'disabled'"
                  class="w-full flex items-center gap-3 p-3 text-left transition-colors cursor-not-allowed opacity-60"
                  :class="{ 'bg-muted/70': selectedIndex === index }"
                >
                  <div class="flex-1 min-w-0">
                    <div class="font-semibold flex items-center gap-2">
                      {{ formatOperatorCallSign(item.operator) }}
                      <StatusBadge v-if="item.operator.isBranchMember" tone="primary" :title="t('netDetail.branchMemberTooltip')">
                        {{ t('netDetail.branchMember') }}
                      </StatusBadge>
                    </div>
                    <div class="text-sm text-muted-foreground">{{ t('netDetail.alreadyAdded') }}</div>
                  </div>
                  <Check class="size-4 flex-shrink-0" />
                </div>

                <button
                  v-else
                  type="button"
                  @click="createNewEntry"
                  class="w-full flex items-center gap-3 p-3 text-left border-t transition-colors"
                  :class="{
                    'bg-success/10': selectedIndex === index,
                    'hover:bg-success/5': selectedIndex !== index
                  }"
                >
                  <div class="size-8 rounded-full bg-success/20 flex items-center justify-center">
                    <Plus class="size-4 text-success-strong" />
                  </div>
                  <div class="flex-1">
                    <div class="font-semibold text-success-strong">{{ searchQuery.toUpperCase() }}</div>
                    <div class="text-sm text-muted-foreground">{{ t('netDetail.createNew') }}</div>
                  </div>
                </button>
              </div>
            </template>

            <EmptyState v-else compact :message="t('operators.noResults')" />
          </template>
        </div>
      </div>
    </div>

    <div
      v-else
      ref="entryPanelRef"
      class="space-y-4"
      @keydown.capture="rememberLocation"
      @keydown="handleEntryKeyDown"
    >
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-3">
          <UserAvatar :picture="selectedEntry.picture" class="size-10" />
          <div>
            <div class="flex items-center gap-2">
              <div class="font-mono font-medium">{{ selectedEntry.callSign }}</div>
              <StatusBadge>
                {{ t('netDetail.addAttendeeOrderLabel', { order: nextAttendeeOrder }) }}
              </StatusBadge>
            </div>
            <div v-if="!selectedEntry.isNew && selectedEntry.name" class="text-sm text-muted-foreground">
              {{ selectedEntry.name }}
            </div>
            <div v-else-if="selectedEntry.isNew" class="text-xs text-success-strong">
              {{ t('netDetail.newOperator') }}
            </div>
          </div>
        </div>
        <IconButton :label="t('common.clear')" @click="clearEntry">
          <X class="size-4" />
        </IconButton>
      </div>

      <p v-if="callSignError" role="alert" class="text-xs text-destructive">{{ callSignError }}</p>

      <div v-if="selectedEntry.isNew" class="grid gap-4">
        <FormField v-slot="{ field }" :label="t('form.callSign')" label-class="text-xs font-medium text-muted-foreground" class="space-y-1">
          <Input
            v-bind="field"
            :model-value="selectedEntry.callSign"
            class="uppercase"
            readonly
          />
        </FormField>
        <FormField data-name-input v-slot="{ field }" :label="t('form.fullName')" label-class="text-xs font-medium text-muted-foreground" class="space-y-1">
          <Input v-bind="field" v-model="selectedEntry.name" />
        </FormField>
      </div>

      <FormField v-else v-slot="{ field }" :label="t('form.fullName')" label-class="text-xs font-medium text-muted-foreground" class="space-y-1">
        <Input v-bind="field" v-model="selectedEntry.name" :placeholder="t('form.fullNamePlaceholder')" />
      </FormField>

      <LocationField
        :model-value="selectedEntry.location"
        :show-map="false"
        id-prefix="add-attendee"
        @update:model-value="onLocationChange"
      />

      <div class="grid gap-4 sm:grid-cols-2">
        <FormField v-slot="{ field }" :label="t('operators.readability')" label-class="text-xs font-medium text-muted-foreground" class="space-y-1">
          <Select v-model="selectedEntry.readability">
            <SelectTrigger v-bind="field" class="w-full">
              <SelectValue>{{ selectedEntry.readability }}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="r in 5" :key="r" :value="String(r)">{{ r }}</SelectItem>
            </SelectContent>
          </Select>
        </FormField>
        <FormField v-slot="{ field }" :label="t('operators.signal')" label-class="text-xs font-medium text-muted-foreground" class="space-y-1">
          <Select v-model="selectedEntry.signalStrength">
            <SelectTrigger v-bind="field" class="w-full">
              <SelectValue>{{ selectedEntry.signalStrength }}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="s in 9" :key="s" :value="String(s)">{{ s }}</SelectItem>
            </SelectContent>
          </Select>
        </FormField>
      </div>

      <div class="flex flex-col items-end gap-1 pt-2">
        <Button
          variant="outline"
          @click="submitOnClick"
          :disabled="!selectedEntry.callSign || isSubmitting"
          class="gap-2"
        >
          <Plus class="size-4" />
          {{ t('netDetail.addAttendee') }}
        </Button>
        <p v-if="!selectedEntry.callSign" class="text-xs text-muted-foreground">
          {{ t('netDetail.addAttendeeCallSignRequired') }}
        </p>
      </div>
    </div>
  </div>
</template>
