<script setup lang="ts">
import { ref, watch, computed, onMounted, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Search, X, Check, AlertTriangle } from 'lucide-vue-next'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import NameTemplateInput from '@/components/nets/NameTemplateInput.vue'
import { translateError, i18n as i18nInstance } from '@/i18n'
import { formatCommunicationChannelLabel } from '@/lib/formatters'
import { api, type ApiError } from '@/lib/api'
import { debounce } from '@/lib/utils'
import { isValidCallSignFormat } from '@/lib/callsign'
import { getTodayIstanbul } from '@/lib/scheduler-name'
import { useBranchStore, type Branch } from '@/stores/branch'
import { useAuthStore } from '@/stores/auth'
import { useFormValidation, useAsyncStaleGuard } from '@/composables'
import type { CommunicationChannel } from '@/types/communication-channel'

interface Operator {
  id: string
  callSign: string
  fullName?: string
  matchedFormerCallSign?: string
  user?: {
    fullName?: string
    role?: string
  }
}

interface BranchCallSign {
  id: string
  callSign: string
  isDefault: boolean
}

const props = defineProps<{
  open: boolean
  defaultBranchId?: string
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'created': []
}>()

const { t, locale } = useI18n()
const branchStore = useBranchStore()
const authStore = useAuthStore()

/** Placeholder keys for name template. */
const SCHEDULER_PLACEHOLDER_KEYS = [
  'branch_name',
  'branch_callsign',
  'day',
  'month',
  'year',
  'day_of_week',
  'time',
  'operator_callsign',
  'operator_name',
] as const

const createMode = ref<'today' | 'scheduled'>('today')
const nameTemplateDefault = computed(() => {
  const currentLocale = locale.value ?? i18nInstance.global.locale.value
  const messages = i18nInstance.global.getLocaleMessage(currentLocale as string) as Record<string, any>
  const nets = messages?.nets as Record<string, string> | undefined
  return nets?.nameTemplateDefault ?? ''
})
const nameTemplate = ref(nameTemplateDefault.value)
const namePlain = ref('')
const scheduledTime = ref('20:00')
const estimatedDurationMinutes = ref(30)
const startDate = ref('')
const recurrence = ref<'one_time' | 'daily' | 'weekly' | 'monthly'>('one_time')
const endDate = ref('')
const selectedOperator = ref<Operator | null>(null)
const isLoading = ref(false)
const isSubmitted = ref(false)

const operatorSearch = ref('')
const operatorSuggestions = ref<Operator[]>([])
const isSearchingOperators = ref(false)
const showOperatorDropdown = ref(false)
const operatorSearchGuard = useAsyncStaleGuard()

const selectedBranchId = ref<string>('')
const availableBranches = ref<Branch[]>([])
const branchCallSigns = ref<BranchCallSign[]>([])
const selectedCallSignId = ref<string>('')
const CALL_SIGN_MANUAL = '__manual__'
const manualCallSign = ref('')
const callSignField = computed(() =>
  selectedCallSignId.value === CALL_SIGN_MANUAL
    ? manualCallSign.value
    : selectedCallSignId.value
)
const isLoadingCallSigns = ref(false)

const channels = ref<CommunicationChannel[]>([])
const selectedChannelIds = ref<string[]>([])
const isLoadingChannels = ref(false)

interface CertificateTemplate {
  id: string
  name: string
  imagePath: string
  elements: unknown[]
}
/** Sentinel for "no template"; SelectItem cannot use value="" */
const NO_TEMPLATE_VALUE = '__none__'

const certificateTemplates = ref<CertificateTemplate[]>([])
const selectedCertificateTemplateId = ref<string>(NO_TEMPLATE_VALUE)
const isLoadingCertificateTemplates = ref(false)

interface SimplexRow {
  checked: boolean
  value: string
}
const simplexRows = ref<SimplexRow[]>([{ checked: false, value: '' }])

// Form validation setup
const validators = computed(() => ({
  name: [
    (_value: string) => {
      const netName = createMode.value === 'today' ? namePlain.value.trim() : nameTemplate.value.trim()
      return netName ? true : t('form.validation.required')
    }
  ],
  operator: [
    (_value: Operator | null) => selectedOperator.value ? true : t('form.validation.required')
  ],
  branch: [
    (_value: string) => selectedBranchId.value ? true : t('form.validation.required')
  ],
  callSign: [
    (_value: string) => {
      if (selectedCallSignId.value === CALL_SIGN_MANUAL) {
        const manual = manualCallSign.value.trim()
        if (!manual) return t('form.validation.required')
        if (!isValidCallSignFormat(manual, { allowSlashes: true })) {
          return t('error.callSignInvalid')
        }
        return true
      }
      return selectedCallSignId.value ? true : t('form.validation.required')
    }
  ],
  startDate: [
    (_value: string) => {
      if (createMode.value === 'scheduled') {
        return startDate.value.trim().length > 0 ? true : t('form.validation.required')
      }
      return true
    }
  ],
  channels: [
    (_value: any) => {
      const allCheckedRowsFilled = simplexRows.value
        .filter(row => row.checked)
        .every(row => row.value.trim())
      const hasChannels = selectedChannelIds.value.length > 0 ||
        simplexRows.value.some(row => row.checked && row.value.trim())
      return (hasChannels && allCheckedRowsFilled) ? true : t('nets.atLeastOneInfrastructureOrSimplexRequired')
    }
  ]
}))

const { validateForm, getFieldError, shouldShowError, fieldErrors } = useFormValidation(
  validators.value,
  {
    name: namePlain,
    operator: selectedOperator,
    branch: selectedBranchId,
    callSign: callSignField,
    startDate: startDate,
    channels: selectedChannelIds
  }
)

const tomorrowISO = computed(() => {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  return d.toISOString().slice(0, 10)
})
const minStartDate = computed(() =>
  createMode.value === 'scheduled' ? tomorrowISO.value : undefined
)

const getBranchForTemplate = () => {
  const branchId = selectedBranchId.value
  return (
    availableBranches.value.find(b => b.id === branchId) ??
    branchStore.approvedBranches.find(b => b.id === branchId) ??
    (branchStore.currentBranch?.id === branchId ? branchStore.currentBranch : null)
  )
}

const formatTemplateString = (source: string, date: Date | null) => {
  const branch = getBranchForTemplate()
  const branchName = branch?.name ?? ''
  const branchCallsign =
    selectedCallSignId.value === CALL_SIGN_MANUAL
      ? manualCallSign.value.trim().toUpperCase()
      : (branchCallSigns.value.find(c => c.id === selectedCallSignId.value)?.callSign ??
        branchCallSigns.value[0]?.callSign ?? '')
  const day = date ? String(date.getDate()).padStart(2, '0') : ''
  const localeCode = locale.value ?? 'tr-TR'
  const month = date
    ? date.toLocaleDateString(localeCode, { month: 'long' })
    : ''
  const year = date ? String(date.getFullYear()) : ''
  const dayOfWeek = date ? date.toLocaleDateString(localeCode, { weekday: 'long' }) : ''
  const time = scheduledTime.value || '20:00'
  const operatorCallsign = selectedOperator.value?.callSign ?? ''
  const operatorName = selectedOperator.value?.fullName ?? selectedOperator.value?.user?.fullName ?? ''
  return source
    .replace(/\{\{branch_name\}\}/gi, branchName)
    .replace(/\{\{branch_callsign\}\}/gi, branchCallsign)
    .replace(/\{\{day\}\}/g, day)
    .replace(/\{\{month\}\}/g, month)
    .replace(/\{\{year\}\}/g, year)
    .replace(/\{\{day_of_week\}\}/g, dayOfWeek)
    .replace(/\{\{time\}\}/g, time)
    .replace(/\{\{operator_callsign\}\}/g, operatorCallsign)
    .replace(/\{\{operator_name\}\}/g, operatorName)
    .replace(/\{\{[^}]*\}\}/g, '')
}

const namePreview = computed(() => {
  const dateForPreview = createMode.value === 'today'
    ? new Date()
    : startDate.value ? new Date(startDate.value + 'T12:00:00') : null
  const source = createMode.value === 'today' ? namePlain.value : nameTemplate.value
  return formatTemplateString(source, dateForPreview)
})

const updateInstantName = () => {
  namePlain.value = formatTemplateString(nameTemplate.value, new Date())
}

const loadAvailableBranches = async () => {
  try {
    const memberships = await api.get<any[]>('/users/me/branches')
    availableBranches.value = memberships
      .filter(m => m.status === 'approved' && (m.role === 'member' || m.role === 'admin' || m.role === 'president'))
      .map(m => m.branch)
      .filter(Boolean)
  } catch (error) {
    console.error('Failed to load branches:', error)
    availableBranches.value = []
  }
}

const loadBranchCallSigns = async (branchId: string) => {
  if (!branchId) {
    branchCallSigns.value = []
    selectedCallSignId.value = ''
    return
  }

  isLoadingCallSigns.value = true
  try {
    const branch = await api.get<Branch>(`/branches/${branchId}`)
    branchCallSigns.value = branch.callSigns || []
    const defaultCallSign = branch.callSigns?.find(cs => cs.isDefault)
    manualCallSign.value = ''
    selectedCallSignId.value =
      defaultCallSign?.id || branch.callSigns?.[0]?.id || CALL_SIGN_MANUAL
  } catch (error) {
    console.error('Failed to load call signs:', error)
    branchCallSigns.value = []
    manualCallSign.value = ''
    selectedCallSignId.value = CALL_SIGN_MANUAL
  } finally {
    isLoadingCallSigns.value = false
  }
}

const loadChannels = async (branchId: string) => {
  if (!branchId) {
    channels.value = []
    selectedChannelIds.value = []
    return
  }

  isLoadingChannels.value = true
  try {
    const response = await api.get<{ data: CommunicationChannel[]; total: number }>(`/branches/${branchId}/communication-channel?pageSize=100`)
    channels.value = response.data.filter(ch => ch.isActive)
  } catch (error) {
    console.error('Failed to load communication channels:', error)
    channels.value = []
  } finally {
    isLoadingChannels.value = false
  }
}

const loadCertificateTemplates = async (branchId: string) => {
  if (!branchId) {
    certificateTemplates.value = []
    selectedCertificateTemplateId.value = NO_TEMPLATE_VALUE
    return
  }
  isLoadingCertificateTemplates.value = true
  try {
    certificateTemplates.value = await api.get<CertificateTemplate[]>(`/branches/${branchId}/certificate-templates`)
  } catch (error) {
    console.error('Failed to load certificate templates:', error)
    certificateTemplates.value = []
  } finally {
    isLoadingCertificateTemplates.value = false
  }
}

watch(selectedBranchId, async (branchId) => {
  selectedCallSignId.value = ''
  manualCallSign.value = ''
  selectedChannelIds.value = []
  selectedCertificateTemplateId.value = NO_TEMPLATE_VALUE
  simplexRows.value = [{ checked: false, value: '' }]
  if (branchId) {
    await Promise.all([
      loadBranchCallSigns(branchId),
      loadChannels(branchId),
      loadCertificateTemplates(branchId)
    ])
  } else {
    branchCallSigns.value = []
    channels.value = []
    certificateTemplates.value = []
  }
  if (createMode.value === 'today') {
    updateInstantName()
  }
})

watch(selectedCallSignId, () => {
  if (createMode.value === 'today') {
    updateInstantName()
  }
})

watch(manualCallSign, () => {
  if (createMode.value === 'today') {
    updateInstantName()
  }
})

watch(nameTemplate, () => {
  if (createMode.value === 'today') {
    updateInstantName()
  }
})

watch(locale, () => {
  if (createMode.value === 'today') {
    updateInstantName()
  }
})

watch(nameTemplateDefault, (newValue, oldValue) => {
  if (
    createMode.value === 'scheduled' &&
    oldValue &&
    nameTemplate.value === oldValue
  ) {
    nameTemplate.value = newValue
  }
})

const getOperatorLabel = (op: Operator) => {
  const displayName = op.user?.fullName || op.fullName
  if (displayName) {
    return `${op.callSign} - ${displayName}`
  }
  return op.callSign
}

const searchOperators = debounce(async (query: string) => {
  if (!query || query.length < 2) {
    operatorSuggestions.value = []
    return
  }
  if (!selectedBranchId.value) {
    operatorSuggestions.value = []
    return
  }
  const token = operatorSearchGuard.beginReplace()
  isSearchingOperators.value = true
  try {
    const response = await api.get<Operator[]>(`/operator/search?q=${encodeURIComponent(query)}&sortBy=managed&branchId=${selectedBranchId.value}&date=${getTodayIstanbul()}`)
    if (!operatorSearchGuard.isCurrent(token)) {
      return
    }
    // "Did you mean" items first.
    operatorSuggestions.value = [...(response || [])].sort(
      (a, b) => Number(!!b.matchedFormerCallSign) - Number(!!a.matchedFormerCallSign)
    )
  } catch {
    if (!operatorSearchGuard.isCurrent(token)) {
      return
    }
    operatorSuggestions.value = []
  } finally {
    if (operatorSearchGuard.isCurrent(token)) {
      isSearchingOperators.value = false
    }
  }
}, 300)

watch(operatorSearch, (val) => {
  if (val) {
    showOperatorDropdown.value = true
    searchOperators(val)
  } else {
    operatorSuggestions.value = []
  }
})

const selectOperator = (op: Operator) => {
  selectedOperator.value = op
  operatorSearch.value = getOperatorLabel(op)
  showOperatorDropdown.value = false
  operatorSuggestions.value = []
}

const clearOperator = () => {
  selectedOperator.value = null
  operatorSearch.value = ''
  operatorSuggestions.value = []
}

const toggleChannel = (channelId: string, e: Event) => {
  const checked = (e.target as HTMLInputElement).checked
  if (checked) {
    if (!selectedChannelIds.value.includes(channelId)) {
      selectedChannelIds.value = [...selectedChannelIds.value, channelId]
    }
  } else {
    selectedChannelIds.value = selectedChannelIds.value.filter(id => id !== channelId)
  }
}

const simplexInputRefs = ref<(HTMLInputElement | null)[]>([])

const setSimplexRowRef = (index: number, el: unknown) => {
  if (!el) {
    simplexInputRefs.value[index] = null
    return
  }
  const root = el as HTMLElement
  const textInput = root.querySelector?.<HTMLInputElement>('input[type="text"]')
  simplexInputRefs.value[index] = textInput ?? null
}

const setSimplexRowChecked = (index: number, checked: boolean) => {
  const row = simplexRows.value[index]
  if (!row) return
  simplexRows.value[index] = { checked, value: row.value }
  if (checked) {
    nextTick(() => simplexInputRefs.value[index]?.focus())
  }
}

const setSimplexRowValue = (index: number, value: string) => {
  const row = simplexRows.value[index]
  if (!row) return
  simplexRows.value[index] = { checked: row.checked, value }
}

const ensureOneEmptySimplexRow = () => {
  const hasEmpty = simplexRows.value.some(row => !row.value.trim())
  if (!hasEmpty) {
    simplexRows.value.push({ checked: false, value: '' })
  }
}

const handleSimplexBlur = (index: number) => {
  const row = simplexRows.value[index]
  if (!row) return
  if (!row.value.trim()) {
    simplexRows.value.splice(index, 1)
    if (simplexRows.value.length === 0) {
      simplexRows.value.push({ checked: false, value: '' })
    } else {
      ensureOneEmptySimplexRow()
    }
    nextTick(() => { simplexInputRefs.value.length = 0 })
  } else {
    ensureOneEmptySimplexRow()
  }
}

const clearSimplexRow = (index: number) => {
  const row = simplexRows.value[index]
  if (!row) return
  simplexRows.value[index] = { ...row, value: '' }
  simplexInputRefs.value[index]?.focus()
}

watch(createMode, (mode) => {
  if (mode === 'scheduled' && startDate.value && startDate.value < tomorrowISO.value) {
    startDate.value = tomorrowISO.value
  }
  if (mode === 'today') {
    updateInstantName()
  }
})

watch(() => props.open, async (isOpen) => {
  if (isOpen) {
    isSubmitted.value = false
    fieldErrors.value = {}
    nameTemplate.value = nameTemplateDefault.value
    namePlain.value = ''
    scheduledTime.value = '20:00'
    estimatedDurationMinutes.value = 30
    recurrence.value = 'one_time'
    endDate.value = ''
    const today = new Date().toISOString().slice(0, 10)
    startDate.value = today
    selectedOperator.value = null
    operatorSearch.value = ''
    operatorSuggestions.value = []
    simplexRows.value = [{ checked: false, value: '' }]

    await loadAvailableBranches()

    // Set default branch
    if (props.defaultBranchId) {
      selectedBranchId.value = props.defaultBranchId
    } else if (branchStore.currentBranch) {
      const membership = availableBranches.value.find(b => b.id === branchStore.currentBranch?.id)
      if (membership) {
        selectedBranchId.value = branchStore.currentBranch.id
      } else if (availableBranches.value.length > 0) {
        const firstBranch = availableBranches.value[0]
        if (firstBranch) selectedBranchId.value = firstBranch.id
      }
    } else if (availableBranches.value.length > 0) {
      const firstBranch = availableBranches.value[0]
      if (firstBranch) selectedBranchId.value = firstBranch.id
    }
  }
})

async function handleSubmit() {
  isSubmitted.value = true

  // Validate form
  const isFormValid = validateForm()
  if (!isFormValid) {
    return
  }

  const hasChannels = selectedChannelIds.value.length > 0
  const simplexFreqs = simplexRows.value
    .filter(row => row.checked && row.value.trim())
    .map(row => row.value.trim())
  const hasSimplex = simplexFreqs.length > 0
  if (!hasChannels && !hasSimplex) {
    toast.error(t('nets.atLeastOneInfrastructureOrSimplex'))
    return
  }
  if (simplexFreqs.length !== new Set(simplexFreqs).size) {
    toast.error(t('nets.duplicateFrequency'))
    return
  }

  if (!selectedOperator.value || !selectedBranchId.value || !selectedCallSignId.value) {
    return
  }

  isLoading.value = true
  try {
    const communicationChannels: Array<{ communicationChannelId?: string; isSimplexAdHoc?: boolean; simplexFrequency?: string }> = []
    selectedChannelIds.value.forEach(channelId => {
      communicationChannels.push({ communicationChannelId: channelId })
    })
    simplexFreqs.forEach(freq => {
      communicationChannels.push({ isSimplexAdHoc: true, simplexFrequency: freq })
    })

    const isToday = createMode.value === 'today'
    const startDateValue = isToday ? new Date().toISOString().slice(0, 10) : startDate.value
    const recurrenceValue = isToday ? 'one_time' : recurrence.value

    await api.post('/net-schedulers', {
      name: (isToday ? namePlain.value.trim() : nameTemplate.value.trim()),
      operatorId: selectedOperator.value.id,
      branchId: selectedBranchId.value,
      branchCallSignId:
        selectedCallSignId.value === CALL_SIGN_MANUAL
          ? null
          : selectedCallSignId.value || null,
      callSign:
        selectedCallSignId.value === CALL_SIGN_MANUAL
          ? manualCallSign.value.trim().toUpperCase()
          : null,
      communicationChannels,
      startDate: startDateValue,
      recurrence: recurrenceValue,
      endDate: recurrenceValue !== 'one_time' && endDate.value ? endDate.value : null,
      scheduledTime: scheduledTime.value,
      estimatedDurationMinutes: estimatedDurationMinutes.value,
      certificateTemplateId:
        selectedCertificateTemplateId.value === NO_TEMPLATE_VALUE
          ? null
          : selectedCertificateTemplateId.value,
    })

    toast.success(t('nets.createSuccess'))
    emit('created')
    emit('update:open', false)
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  if (authStore.isAuthenticated) {
    loadAvailableBranches()
  }
})
</script>

<template>
  <Sheet :open="open" @update:open="emit('update:open', $event)">
    <SheetContent class="sm:max-w-md overflow-y-auto px-4 sm:px-6">
      <SheetHeader>
        <SheetTitle>{{ t('nets.createNet') }}</SheetTitle>
        <SheetDescription>{{ t('nets.createDescription') }}</SheetDescription>
      </SheetHeader>

      <form @submit.prevent="handleSubmit" class="space-y-4 py-4 px-1">
        <div class="space-y-2">
          <Label class="text-sm font-medium text-muted-foreground">{{ t('nets.createType') }}</Label>
          <div class="flex flex-row flex-wrap gap-4">
            <label class="flex items-center gap-2 cursor-pointer">
              <input v-model="createMode" type="radio" value="today" class="rounded border-input" />
              <span>{{ t('nets.createModeToday') }}</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer">
              <input v-model="createMode" type="radio" value="scheduled" class="rounded border-input" />
              <span>{{ t('nets.createModeScheduled') }}</span>
            </label>
          </div>
        </div>

        <template v-if="createMode === 'scheduled'">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="space-y-2">
              <Label for="startDate">{{ t('scheduler.startDate') }}</Label>
              <Input id="startDate" v-model="startDate" type="date" :min="minStartDate" class="w-full"
                :class="shouldShowError('startDate', isSubmitted) ? 'border-destructive' : ''" />
              <p v-if="shouldShowError('startDate', isSubmitted)" class="text-xs text-destructive">
                {{ getFieldError('startDate') }}
              </p>
            </div>
            <div class="space-y-2">
              <Label for="recurrence">{{ t('scheduler.recurrence') }}</Label>
              <Select v-model="recurrence">
                <SelectTrigger id="recurrence" class="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="one_time">{{ t('scheduler.oneTime') }}</SelectItem>
                  <SelectItem value="daily">{{ t('scheduler.daily') }}</SelectItem>
                  <SelectItem value="weekly">{{ t('scheduler.weekly') }}</SelectItem>
                  <SelectItem value="monthly">{{ t('scheduler.monthly') }}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div v-if="recurrence !== 'one_time'" class="space-y-2">
            <Label for="endDate">{{ t('scheduler.endDate') }}</Label>
            <Input id="endDate" v-model="endDate" type="date" class="w-full" />
          </div>
        </template>

        <div class="space-y-2">
          <Label for="branch">{{ t('nets.branch') }}</Label>
          <Select v-model="selectedBranchId" :disabled="isLoadingCallSigns">
            <SelectTrigger id="branch" class="w-full"
              :class="shouldShowError('branch', isSubmitted) ? 'border-destructive' : ''">
              <SelectValue :placeholder="t('nets.selectBranch')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="branch in availableBranches" :key="branch.id" :value="branch.id">
                {{ branch.name }}
              </SelectItem>
            </SelectContent>
          </Select>
          <p v-if="shouldShowError('branch', isSubmitted)" class="text-xs text-destructive">
            {{ getFieldError('branch') }}
          </p>
          <p class="text-xs text-amber-600 dark:text-amber-500 flex items-center gap-1">
            <AlertTriangle class="h-3 w-3" />
            {{ t('nets.branchCannotBeChanged') }}
          </p>
        </div>

        <div class="space-y-2">
          <Label for="callSign">{{ t('nets.branchCallSign') }}</Label>
          <Select v-model="selectedCallSignId" :disabled="!selectedBranchId || isLoadingCallSigns">
            <SelectTrigger id="callSign" class="w-full"
              :class="shouldShowError('callSign', isSubmitted) ? 'border-destructive' : ''">
              <SelectValue :placeholder="t('nets.selectCallSign')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="cs in branchCallSigns" :key="cs.id" :value="cs.id">
                {{ cs.callSign }} {{ cs.isDefault ? `(${t('branches.defaultCallSign')})` : '' }}
              </SelectItem>
              <SelectItem :value="CALL_SIGN_MANUAL">{{ t('nets.callSignManual') }}</SelectItem>
            </SelectContent>
          </Select>
          <Input
            v-if="selectedCallSignId === CALL_SIGN_MANUAL"
            id="callSignManual"
            :model-value="manualCallSign"
            @update:model-value="manualCallSign = String($event).toUpperCase()"
            :placeholder="t('nets.callSignManualPlaceholder')"
          />
          <p v-if="shouldShowError('callSign', isSubmitted)" class="text-xs text-destructive">
            {{ getFieldError('callSign') }}
          </p>
        </div>

        <div v-if="certificateTemplates.length > 0" class="space-y-2">
          <Label for="certificateTemplate">{{ t('certificates.template') }}</Label>
          <Select v-model="selectedCertificateTemplateId"
            :disabled="!selectedBranchId || isLoadingCertificateTemplates">
            <SelectTrigger id="certificateTemplate" class="w-full">
              <SelectValue :placeholder="t('certificates.noTemplate')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem :value="NO_TEMPLATE_VALUE">{{ t('certificates.noTemplate') }}</SelectItem>
              <SelectItem v-for="tpl in certificateTemplates" :key="tpl.id" :value="tpl.id">
                {{ tpl.name }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div class="space-y-2">
          <Label for="name">Çevrim adı</Label>
          <template v-if="createMode === 'scheduled'">
            <NameTemplateInput v-model="nameTemplate" :placeholder-keys="SCHEDULER_PLACEHOLDER_KEYS" />
          </template>
          <template v-else>
            <Input id="name" v-model="namePlain" type="text" class="w-full"
              :class="shouldShowError('name', isSubmitted) ? 'border-destructive' : ''" />
          </template>
          <p v-if="shouldShowError('name', isSubmitted)" class="text-xs text-destructive">
            {{ getFieldError('name') }}
          </p>
          <p v-if="createMode === 'scheduled'"
            class="text-xs text-muted-foreground break-words whitespace-normal min-w-0">
            {{ t('nets.namePreview') }}: {{ namePreview }}
          </p>
        </div>

        <div class="grid grid-cols-2 gap-4">
          <div class="space-y-2">
            <Label for="scheduledTime">{{ t('nets.scheduledTime') }}</Label>
            <Input id="scheduledTime" v-model="scheduledTime" type="time" class="w-full" />
          </div>
          <div class="space-y-2">
            <Label for="estimatedDuration">{{ t('nets.estimatedDuration') }}</Label>
            <div class="flex items-center gap-2">
              <Input id="estimatedDuration" v-model.number="estimatedDurationMinutes" type="number" min="1" max="480"
                class="w-full" />
              <span class="text-sm text-muted-foreground shrink-0">{{ t('nets.minutes') }}</span>
            </div>
          </div>
        </div>

        <div class="space-y-2">
          <Label for="operator">{{ t('nets.operator') }}</Label>
          <div class="relative">
            <Search class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input id="operator" v-model="operatorSearch" type="text" :placeholder="t('nets.searchOperatorPlaceholder')"
              class="pl-9 pr-9" :class="shouldShowError('operator', isSubmitted) ? 'border-destructive' : ''"
              @focus="showOperatorDropdown = operatorSearch.length >= 2" />
            <button v-if="operatorSearch" type="button"
              class="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              :aria-label="t('common.clear')" @click="clearOperator">
              <X class="h-4 w-4" />
            </button>

            <div v-if="showOperatorDropdown && (operatorSuggestions.length > 0 || isSearchingOperators)"
              class="absolute top-full left-0 right-0 mt-1 bg-background border border-border rounded-lg shadow-lg z-50 max-h-48 overflow-y-auto">
              <div v-if="isSearchingOperators" class="p-3 text-center text-sm text-muted-foreground">
                {{ t('common.loading') }}
              </div>
              <template v-else>
                <button v-for="op in operatorSuggestions" :key="op.id" type="button" @click="selectOperator(op)"
                  class="w-full flex items-center gap-2 p-3 text-left hover:bg-muted/50 transition-colors">
                  <div class="flex-1 min-w-0">
                    <div class="font-medium">{{ op.matchedFormerCallSign ? t('operators.didYouMean', { callSign: op.callSign }) : op.callSign }}</div>
                    <div v-if="op.user?.fullName || op.fullName" class="text-sm text-muted-foreground truncate">
                      {{ op.user?.fullName || op.fullName }}
                    </div>
                  </div>
                  <Check v-if="selectedOperator?.id === op.id" class="h-4 w-4 text-primary flex-shrink-0" />
                </button>
                <div v-if="operatorSuggestions.length === 0" class="p-3 text-center text-sm text-muted-foreground">
                  {{ t('operators.noResults') }}
                </div>
              </template>
            </div>
          </div>
          <p v-if="shouldShowError('operator', isSubmitted)" class="text-xs text-destructive">
            {{ getFieldError('operator') }}
          </p>
          <p v-else-if="operatorSearch && operatorSearch.length < 2" class="text-xs text-muted-foreground">
            {{ t('nets.minSearchChars') }}
          </p>
        </div>

        <Separator />

        <div class="space-y-3">
          <Label class="text-sm font-medium text-muted-foreground">{{ t('nets.communicationChannelSection') }}</Label>
          <div v-if="isLoadingChannels" class="text-sm text-muted-foreground py-2">
            {{ t('common.loading') }}
          </div>
          <template v-else>
            <p v-if="channels.length === 0 && selectedBranchId" class="text-sm text-muted-foreground py-1 -mx-2">
              {{ t('nets.noInfrastructureAvailable') }}
            </p>
            <div v-else-if="channels.length > 0" class="space-y-2">
              <label v-for="ch in channels" :key="ch.id"
                class="flex items-center gap-2 cursor-pointer hover:bg-muted/50 rounded px-2 py-1.5 -mx-2 -my-1.5">
                <input type="checkbox" :checked="selectedChannelIds.includes(ch.id)"
                  class="h-4 w-4 shrink-0 rounded border border-input bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  @change="toggleChannel(ch.id, $event)" />
                <span class="font-medium text-sm">{{ formatCommunicationChannelLabel({ communicationChannel: ch })
                  }}</span>
                <span class="text-xs text-muted-foreground ml-auto">{{ t(`communicationChannels.types.${ch.type}`)
                  }}</span>
              </label>
            </div>
            <div class="space-y-2">
              <div v-for="(row, i) in simplexRows" :key="i" :ref="(el) => setSimplexRowRef(i, el)"
                class="flex items-center gap-2 hover:bg-muted/50 rounded px-2 py-1 -mx-2 -my-1">
                <input type="checkbox" :checked="row.checked"
                  class="h-4 w-4 shrink-0 rounded border border-input bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  @change="(e: Event) => setSimplexRowChecked(i, (e.target as HTMLInputElement).checked)" />
                <div class="relative z-[1] flex-1 min-w-0 min-w-[6rem] cursor-text">
                  <input type="text" :value="row.value"
                    class="border-input h-8 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 pr-8 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
                    :class="{ 'border-destructive': row.checked && !row.value.trim() }"
                    @input="(e: Event) => setSimplexRowValue(i, (e.target as HTMLInputElement).value)"
                    @focus="setSimplexRowChecked(i, true)" @blur="handleSimplexBlur(i)" />
                  <button v-if="row.value" type="button"
                    class="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    :aria-label="t('common.clear')" @click.stop="clearSimplexRow(i)">
                    <X class="h-3.5 w-3.5" />
                  </button>
                </div>
                <span class="text-xs text-muted-foreground ml-auto shrink-0">{{ t('nets.simplexLabel') }}</span>
              </div>
            </div>
          </template>
          <p v-if="shouldShowError('channels', isSubmitted)" class="text-xs text-destructive">
            {{ getFieldError('channels') }}
          </p>
        </div>

        <div class="trac-sheet-actions">
          <Button type="button" variant="outline" class="trac-sheet-btn" @click="emit('update:open', false)">
            <X class="h-4 w-4 mr-2" />
            {{ t('common.cancel') }}
          </Button>
          <Button type="submit" class="trac-sheet-btn" :disabled="isLoading">
            <Check class="h-4 w-4 mr-2" />
            {{ isLoading ? t('common.loading') : t('nets.create') }}
          </Button>
        </div>
      </form>
    </SheetContent>
  </Sheet>
</template>
