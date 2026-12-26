<script setup lang="ts">
import { ref, watch, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { AlertTriangle } from 'lucide-vue-next'
import { FormField, FormSheet } from '@/components/shared'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import NameTemplateInput from '@/components/nets/NameTemplateInput.vue'
import NetFormFields from '@/components/nets/NetFormFields.vue'
import {
  CALL_SIGN_MANUAL,
  NO_TEMPLATE_VALUE,
  emptySimplexRow,
  useNetForm,
} from '@/components/nets/useNetForm'
import { translateError, i18n as i18nInstance } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { nameTemplateDateParts, shiftDateStr } from '@/lib/scheduler-name'
import { istanbulDay } from '@/lib/istanbul-day'
import { useBranchStore, type Branch } from '@/stores/branch'
import { useAuthStore } from '@/stores/auth'
import { useFormValidation } from '@/composables'

const props = defineProps<{
  open: boolean
  defaultBranchId?: string
  /** Mode selected when the sheet opens */
  initialMode?: 'today' | 'scheduled'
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
const startDate = ref('')
const recurrence = ref<'one_time' | 'daily' | 'weekly' | 'monthly'>('one_time')
const endDate = ref('')
const isLoading = ref(false)

const selectedBranchId = ref<string>('')
const availableBranches = ref<Branch[]>([])

const form = useNetForm({
  branchId: () => selectedBranchId.value || undefined,
  searchDate: () => istanbulDay(),
  searchSelectedLabel: true,
})
const {
  scheduledTime,
  estimatedDurationMinutes,
  selectedOperator,
  operatorSearch,
  operatorSuggestions,
  branchCallSigns,
  selectedCallSignId,
  manualCallSign,
  certificateTemplates,
  selectedCertificateTemplateId,
  channels,
  selectedChannelIds,
  simplexRows,
  isLoadingCallSigns,
} = form

// Form validation setup
const validators = {
  name: [
    (_value: string) => {
      const netName = createMode.value === 'today' ? namePlain.value.trim() : nameTemplate.value.trim()
      return netName ? true : t('form.validation.required')
    }
  ],
  branch: [
    (_value: string) => selectedBranchId.value ? true : t('form.validation.required')
  ],
  startDate: [
    (_value: string) => {
      if (createMode.value === 'scheduled') {
        return startDate.value.trim().length > 0 ? true : t('form.validation.required')
      }
      return true
    }
  ],
  ...form.validators,
}

const { errorOf, touchField, submitForm, resetValidation } = useFormValidation(
  validators,
  {
    name: namePlain,
    branch: selectedBranchId,
    startDate: startDate,
    ...form.validatedFields,
  }
)

/** Tomorrow (YYYY-MM-DD) by the API's Europe/Istanbul day boundary. */
const tomorrowISO = computed(() => shiftDateStr(istanbulDay(), 1))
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

/** Fills a name template for a calendar day (YYYY-MM-DD), with the API's month and day names. */
const formatTemplateString = (source: string, dateStr: string | null) => {
  const branch = getBranchForTemplate()
  const branchName = branch?.name ?? ''
  const branchCallsign =
    selectedCallSignId.value === CALL_SIGN_MANUAL
      ? manualCallSign.value.trim().toUpperCase()
      : (branchCallSigns.value.find(c => c.id === selectedCallSignId.value)?.callSign ??
        branchCallSigns.value[0]?.callSign ?? '')
  const { day, month, year, dayOfWeek } = dateStr
    ? nameTemplateDateParts(dateStr, locale.value)
    : { day: '', month: '', year: '', dayOfWeek: '' }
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
  const dateForPreview = createMode.value === 'today' ? istanbulDay() : startDate.value || null
  const source = createMode.value === 'today' ? namePlain.value : nameTemplate.value
  return formatTemplateString(source, dateForPreview)
})

const updateInstantName = () => {
  namePlain.value = formatTemplateString(nameTemplate.value, istanbulDay())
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
  await form.loadBranchCallSigns(branchId)
  const defaultCallSign = branchCallSigns.value.find(cs => cs.isDefault)
  manualCallSign.value = ''
  selectedCallSignId.value =
    defaultCallSign?.id || branchCallSigns.value[0]?.id || CALL_SIGN_MANUAL
}

watch(selectedBranchId, async (branchId) => {
  selectedCallSignId.value = ''
  manualCallSign.value = ''
  selectedChannelIds.value = []
  selectedCertificateTemplateId.value = NO_TEMPLATE_VALUE
  simplexRows.value = [emptySimplexRow()]
  if (branchId) {
    await Promise.all([
      loadBranchCallSigns(branchId),
      form.loadChannels(branchId),
      form.loadCertificateTemplates(branchId)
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
    resetValidation()
    if (props.initialMode) createMode.value = props.initialMode
    nameTemplate.value = nameTemplateDefault.value
    namePlain.value = ''
    scheduledTime.value = '20:00'
    estimatedDurationMinutes.value = 30
    recurrence.value = 'one_time'
    endDate.value = ''
    startDate.value = createMode.value === 'scheduled' ? tomorrowISO.value : istanbulDay()
    selectedOperator.value = null
    operatorSearch.value = ''
    operatorSuggestions.value = []
    simplexRows.value = [emptySimplexRow()]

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
  // Validate form
  const isFormValid = submitForm()
  if (!isFormValid) {
    return
  }

  const communicationChannels = form.buildChannelsPayload()

  if (!selectedOperator.value || !selectedBranchId.value || !selectedCallSignId.value) {
    return
  }

  isLoading.value = true
  try {
    const isToday = createMode.value === 'today'
    const startDateValue = isToday ? istanbulDay() : startDate.value
    const recurrenceValue = isToday ? 'one_time' : recurrence.value

    await api.post('/net-schedulers', {
      name: (isToday ? namePlain.value.trim() : nameTemplate.value.trim()),
      operatorId: selectedOperator.value.id,
      branchId: selectedBranchId.value,
      ...form.callSignPayload(),
      communicationChannels,
      startDate: startDateValue,
      recurrence: recurrenceValue,
      endDate: recurrenceValue !== 'one_time' && endDate.value ? endDate.value : null,
      scheduledTime: scheduledTime.value,
      estimatedDurationMinutes: estimatedDurationMinutes.value,
      certificateTemplateId: form.certificateTemplatePayload(),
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
  <FormSheet
    :open="open"
    size="sm"
    :title="t('nets.createNet')"
    :description="t('nets.createDescription')"
    :submitting="isLoading"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <FormField group :label="t('nets.createType')" required label-class="text-sm font-medium text-muted-foreground">
      <div class="flex flex-row flex-wrap gap-4">
        <label class="flex cursor-pointer items-center gap-2">
          <input v-model="createMode" type="radio" value="today" class="rounded-md border-input" />
          <span>{{ t('nets.createModeToday') }}</span>
        </label>
        <label class="flex cursor-pointer items-center gap-2">
          <input v-model="createMode" type="radio" value="scheduled" class="rounded-md border-input" />
          <span>{{ t('nets.createModeScheduled') }}</span>
        </label>
      </div>
    </FormField>

    <template v-if="createMode === 'scheduled'">
      <FormField id="recurrence" v-slot="{ field }" :label="t('scheduler.recurrence')" required>
          <Select v-model="recurrence">
            <SelectTrigger v-bind="field" class="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="one_time">{{ t('scheduler.oneTime') }}</SelectItem>
              <SelectItem value="daily">{{ t('scheduler.daily') }}</SelectItem>
              <SelectItem value="weekly">{{ t('scheduler.weekly') }}</SelectItem>
              <SelectItem value="monthly">{{ t('scheduler.monthly') }}</SelectItem>
            </SelectContent>
          </Select>
        </FormField>
      <div class="grid gap-4 sm:grid-cols-2">
        <FormField
          id="startDate"
          v-slot="{ field }"
          :label="t('scheduler.startDate')"
          required
          :error="errorOf('startDate')"
          @blur="touchField('startDate')"
        >
          <Input v-bind="field" v-model="startDate" type="date" :min="minStartDate" class="w-full" />
        </FormField>
      <FormField v-if="recurrence !== 'one_time'" id="endDate" v-slot="{ field }" :label="t('scheduler.endDate')">
        <Input v-bind="field" v-model="endDate" type="date" class="w-full" />
      </FormField>
      </div>
    </template>

    <FormField
      id="branch"
      :label="t('nets.branch')"
      required
      :error="errorOf('branch')"
      @blur="touchField('branch')"
    >
      <template #default="{ field }">
        <Select v-model="selectedBranchId" :disabled="isLoadingCallSigns">
          <SelectTrigger v-bind="field" class="w-full">
            <SelectValue :placeholder="t('nets.selectBranch')" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="branch in availableBranches" :key="branch.id" :value="branch.id">
              {{ branch.name }}
            </SelectItem>
          </SelectContent>
        </Select>
      </template>
      <template #hint>
        <span class="flex items-center gap-1 text-warning-strong">
          <AlertTriangle class="size-3.5" aria-hidden="true" />
          {{ t('nets.branchCannotBeChanged') }}
        </span>
      </template>
    </FormField>

    <NetFormFields
      :form="form"
      :error="errorOf"
      :touch="touchField"
      :has-branch="!!selectedBranchId"
      :branch-id="selectedBranchId"
      :branch-name="availableBranches.find((b) => b.id === selectedBranchId)?.name"
      :net-name="createMode === 'today' ? namePlain : undefined"
      :net-date="createMode === 'today' ? istanbulDay() : undefined"
    >
      <template #name>
        <FormField
          v-if="createMode === 'scheduled'"
          group
          :label="t('nets.netName')"
          required
          :error="errorOf('name')"
          :hint="`${t('nets.namePreview')}: ${namePreview}`"
          class="min-w-0 break-words"
          @blur="touchField('name')"
        >
          <NameTemplateInput v-model="nameTemplate" :placeholder-keys="SCHEDULER_PLACEHOLDER_KEYS" />
        </FormField>
        <FormField
          v-else
          id="name"
          v-slot="{ field }"
          :label="t('nets.netName')"
          required
          :error="errorOf('name')"
          @blur="touchField('name')"
        >
          <Input v-bind="field" v-model="namePlain" type="text" class="w-full" />
        </FormField>
      </template>
    </NetFormFields>
  </FormSheet>
</template>
