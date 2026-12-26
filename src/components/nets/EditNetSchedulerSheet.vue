<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import CertificateTemplatePicker from '@/components/certificates/CertificateTemplatePicker.vue'
import type { CertificateValues } from '@/components/certificates/certificate-fields'
import { FormField, FormSheet } from '@/components/shared'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import NameTemplateInput from '@/components/nets/NameTemplateInput.vue'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { isValidCallSignFormat } from '@/lib/callsign'
import { useFormValidation } from '@/composables'
import { nameTemplateDateParts } from '@/lib/scheduler-name'
import type { CertificateTemplate } from '@/types/certificate'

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

interface BranchCallSign {
  id: string
  callSign: string
  isDefault: boolean
}

interface Scheduler {
  id: string
  name: string
  branchId?: string
  startDate: string
  recurrence: string
  endDate: string | null
  scheduledTime: string
  estimatedDurationMinutes: number
  certificateTemplateId?: string | null
  branchCallSignId?: string | null
  callSign?: string | null
  branch?: { id?: string; name: string }
  branchCallSign?: { id?: string; callSign?: string } | null
  operator?: { callSign: string; fullName?: string }
}

const props = defineProps<{
  open: boolean
  schedulerId: string | null
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'updated': []
}>()

const { t, locale } = useI18n()

const scheduler = ref<Scheduler | null>(null)
const name = ref('')
const scheduledTime = ref('20:00')

const namePreview = computed(() => {
  const s = scheduler.value
  if (!s?.startDate) return name.value.replace(/\{\{[^}]*\}\}/g, '')
  const branchName = s.branch?.name ?? ''
  const branchCallsign = branchCallSignDisplay.value
  const { day, month, year, dayOfWeek } = nameTemplateDateParts(s.startDate, locale.value)
  const time = (scheduledTime.value || (s.scheduledTime?.slice(0, 5) ?? '20:00'))
  const operatorCallsign = s.operator?.callSign ?? ''
  const operatorName = s.operator?.fullName ?? ''
  return name.value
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
})

const estimatedDurationMinutes = ref(30)
const recurrence = ref<'one_time' | 'daily' | 'weekly' | 'monthly'>('one_time')
const endDate = ref('')
const isLoading = ref(false)
const isLoadingDetail = ref(false)

/** Sentinel for "no template"; SelectItem cannot use value="" */
const NO_TEMPLATE_VALUE = '__none__'

const certificateTemplates = ref<CertificateTemplate[]>([])
const selectedCertificateTemplateId = ref<string>(NO_TEMPLATE_VALUE)
const isLoadingCertificateTemplates = ref(false)
const branchCallSigns = ref<BranchCallSign[]>([])
const selectedCallSignId = ref('')
const CALL_SIGN_MANUAL = '__manual__'
const manualCallSign = ref('')
const callSignField = computed(() =>
  selectedCallSignId.value === CALL_SIGN_MANUAL
    ? manualCallSign.value
    : selectedCallSignId.value
)
const isLoadingCallSigns = ref(false)

// Form validation setup
const validators = computed(() => ({
  name: [
    (_value: string) => name.value.trim() ? true : t('form.validation.required')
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
    },
  ],
}))

const { errorOf, touchField, submitForm, resetValidation } = useFormValidation(
  validators.value,
  { name: name, callSign: callSignField }
)

const scheduledTimeDisplay = computed(() => {
  const raw = scheduler.value?.scheduledTime ?? '20:00:00'
  return raw.slice(0, 5)
})

const branchDisplayName = computed(() => scheduler.value?.branch?.name ?? '')
const branchCallSignDisplay = computed(() => {
  if (selectedCallSignId.value === CALL_SIGN_MANUAL) {
    return manualCallSign.value.trim().toUpperCase()
  }
  const selectedCallSign = branchCallSigns.value.find(
    callSign => callSign.id === selectedCallSignId.value,
  )
  return selectedCallSign?.callSign ?? scheduler.value?.branchCallSign?.callSign ?? ''
})

const loadBranchCallSigns = async (branchId: string) => {
  if (!branchId) {
    branchCallSigns.value = []
    selectedCallSignId.value = ''
    return
  }

  isLoadingCallSigns.value = true
  try {
    const branchData = await api.get<{ callSigns?: BranchCallSign[] }>(`/branches/${branchId}`)
    branchCallSigns.value = branchData.callSigns || []
    if (!selectedCallSignId.value) {
      selectedCallSignId.value = branchCallSigns.value[0]?.id ?? CALL_SIGN_MANUAL
    }
  } catch (error) {
    console.error('Failed to load call signs:', error)
    branchCallSigns.value = []
    selectedCallSignId.value = CALL_SIGN_MANUAL
  } finally {
    isLoadingCallSigns.value = false
  }
}

const loadCertificateTemplates = async (branchId: string) => {
  if (!branchId) {
    certificateTemplates.value = []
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

/** The picker uses `''` for no template, the form keeps `NO_TEMPLATE_VALUE`. */
const pickerTemplateId = computed({
  get: () =>
    selectedCertificateTemplateId.value === NO_TEMPLATE_VALUE ? '' : selectedCertificateTemplateId.value,
  set: (value) => { selectedCertificateTemplateId.value = value || NO_TEMPLATE_VALUE },
})

const templateBranchId = computed(() => scheduler.value?.branchId ?? scheduler.value?.branch?.id ?? '')

/** The name is a template and the dates are not fixed, so only the branch is known. */
const certificateValues = computed<CertificateValues>(() =>
  Object.fromEntries(
    Object.entries({
      branch_name: branchDisplayName.value,
      branch_callsign: branchCallSignDisplay.value,
    }).filter(([, value]) => value),
  ),
)

const reloadTemplates = () => loadCertificateTemplates(templateBranchId.value)

const loadScheduler = async () => {
  if (!props.schedulerId) return
  isLoadingDetail.value = true
  try {
    scheduler.value = await api.get<Scheduler>(`/net-schedulers/${props.schedulerId}`)
    const s = scheduler.value
    name.value = s.name
    scheduledTime.value = scheduledTimeDisplay.value
    estimatedDurationMinutes.value = s.estimatedDurationMinutes ?? 30
    recurrence.value = s.recurrence as typeof recurrence.value
    endDate.value = s.endDate ?? ''
    selectedCertificateTemplateId.value = s.certificateTemplateId ?? NO_TEMPLATE_VALUE
    manualCallSign.value = ''
    if (s.branchCallSignId) {
      selectedCallSignId.value = s.branchCallSignId
    } else if (s.callSign) {
      selectedCallSignId.value = CALL_SIGN_MANUAL
      manualCallSign.value = s.callSign
    } else {
      selectedCallSignId.value = ''
    }
    const branchId = s.branchId ?? (s.branch as { id?: string } | undefined)?.id
    if (branchId) {
      await loadBranchCallSigns(branchId)
      await loadCertificateTemplates(branchId)
    } else {
      branchCallSigns.value = []
      certificateTemplates.value = []
    }
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isLoadingDetail.value = false
  }
}

watch([() => props.open, () => props.schedulerId], () => {
  if (props.open && props.schedulerId) {
    resetValidation()
    loadScheduler()
  } else {
    scheduler.value = null
  }
})

async function handleSubmit() {
  // Validate form
  const isFormValid = submitForm()
  if (!isFormValid) {
    return
  }

  if (!props.schedulerId) return
  isLoading.value = true
  try {
    await api.patch(`/net-schedulers/${props.schedulerId}`, {
      name: name.value.trim(),
      scheduledTime: scheduledTime.value,
      estimatedDurationMinutes: estimatedDurationMinutes.value,
      recurrence: recurrence.value,
      endDate: recurrence.value !== 'one_time' && endDate.value ? endDate.value : null,
      certificateTemplateId:
        selectedCertificateTemplateId.value === NO_TEMPLATE_VALUE
          ? null
          : selectedCertificateTemplateId.value,
      branchCallSignId:
        selectedCallSignId.value === CALL_SIGN_MANUAL
          ? null
          : selectedCallSignId.value || null,
      callSign:
        selectedCallSignId.value === CALL_SIGN_MANUAL
          ? manualCallSign.value.trim().toUpperCase()
          : null,
    })
    toast.success(t('scheduler.updateSuccess'))
    emit('updated')
    emit('update:open', false)
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isLoading.value = false
  }
}

</script>

<template>
  <FormSheet
    :open="open"
    size="sm"
    :title="t('scheduler.edit')"
    :description="t('scheduler.editDescription')"
    :submitting="isLoading"
    :submit-disabled="isLoadingDetail || !scheduler"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <div v-if="isLoadingDetail" class="space-y-4 py-2">
      <Skeleton class="h-9 w-full" />
      <Skeleton class="h-9 w-full" />
      <Skeleton class="h-9 w-full" />
    </div>

    <template v-else-if="scheduler">
      <FormField id="branch" v-slot="{ field }" :label="t('nets.branch')">
        <Input v-bind="field" :model-value="branchDisplayName" type="text" disabled class="w-full" />
      </FormField>

      <FormField id="callSign" v-slot="{ field }" :label="t('nets.branchCallSign')" required :error="errorOf('callSign')" @blur="touchField('callSign')">
        <Select v-model="selectedCallSignId" :disabled="!branchDisplayName || isLoadingCallSigns">
          <SelectTrigger v-bind="field" class="w-full">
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
          :placeholder="t('nets.callSignManualPlaceholder')"
          @update:model-value="manualCallSign = String($event).toUpperCase()"
        />
      </FormField>

      <FormField
        group
        :label="t('nets.nameTemplate')"
        required
        :error="errorOf('name')"
        @blur="touchField('name')"
        :hint="`${t('nets.namePreview')}: ${namePreview}`"
        class="min-w-0 break-words"
      >
        <NameTemplateInput v-model="name" :placeholder-keys="SCHEDULER_PLACEHOLDER_KEYS" />
      </FormField>

      <FormField
        id="certificateTemplate"
        v-slot="{ field }"
        :label="t('certificates.template')"
      >
        <CertificateTemplatePicker
          v-bind="field"
          v-model="pickerTemplateId"
          :templates="certificateTemplates"
          :branch-id="templateBranchId"
          context="net"
          :reload="reloadTemplates"
          allow-none
          :known-values="certificateValues"
          :branch-name="branchDisplayName"
          :branch-call-sign="branchCallSignDisplay"
          :loading="isLoadingCertificateTemplates"
        />
      </FormField>

      <FormField
        id="startDate"
        v-slot="{ field }"
        :label="t('scheduler.startDate')"
        :hint="t('error.schedulerStartDateImmutable')"
      >
        <Input v-bind="field" :model-value="scheduler.startDate" type="date" disabled class="w-full" />
      </FormField>

      <FormField id="recurrence" v-slot="{ field }" :label="t('scheduler.recurrence')">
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

      <FormField v-if="recurrence !== 'one_time'" id="endDate" v-slot="{ field }" :label="t('scheduler.endDate')">
        <Input v-bind="field" v-model="endDate" type="date" class="w-full" />
      </FormField>

      <div class="grid gap-4 sm:grid-cols-2">
        <FormField id="scheduledTime" v-slot="{ field }" :label="t('nets.scheduledTime')">
          <Input v-bind="field" v-model="scheduledTime" type="time" class="w-full" />
        </FormField>
        <FormField id="estimatedDuration" v-slot="{ field }" :label="t('nets.estimatedDuration')">
          <div class="flex items-center gap-2">
            <Input
              v-bind="field"
              v-model.number="estimatedDurationMinutes"
              type="number"
              min="1"
              max="480"
              class="w-full"
            />
            <span class="shrink-0 text-sm text-muted-foreground">{{ t('nets.minutes') }}</span>
          </div>
        </FormField>
      </div>
    </template>
  </FormSheet>
</template>
