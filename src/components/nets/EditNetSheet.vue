<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FormField, FormSheet } from '@/components/shared'
import { Input } from '@/components/ui/input'
import NetFormFields from '@/components/nets/NetFormFields.vue'
import {
  CALL_SIGN_MANUAL,
  NO_TEMPLATE_VALUE,
  emptySimplexRow,
  getOperatorLabel,
  useNetForm,
  type NetFormCallSign,
  type NetFormCertificateTemplate,
  type NetFormOperator,
} from '@/components/nets/useNetForm'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { getTodayIstanbul } from '@/lib/scheduler-name'
import { useFormValidation } from '@/composables'

interface NetCommunicationChannel {
  id: string
  communicationChannelId?: string
  isSimplexAdHoc?: boolean
  simplexFrequency?: string
}

interface Net {
  id: string
  name: string
  operator: NetFormOperator
  branch?: {
    id: string
    name: string
    isHeadquarters?: boolean
    callSigns?: NetFormCallSign[]
  }
  branchId?: string
  branchCallSignId?: string
  callSign?: string | null
  branchCallSign?: NetFormCallSign
  certificateTemplateId?: string | null
  certificateTemplate?: NetFormCertificateTemplate | null
  communicationChannels?: NetCommunicationChannel[]
  startedAt?: string | null
  endedAt?: string | null
  scheduledAt?: string | null
  createdAt?: string | null
  estimatedDurationMinutes?: number | null
}

const props = defineProps<{
  open: boolean
  net: Net
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'updated': []
}>()

const { t } = useI18n()

const name = ref('')
const startedAtDate = ref('')
const startedAtTime = ref('')
const endedAtDate = ref('')
const endedAtTime = ref('')
const isLoading = ref(false)
const isSubmitted = ref(false)
const branchDisplayName = ref('')

const ISTANBUL_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' })

/** The net's reference day (startedAt, else scheduledAt, else createdAt, else today), Europe/Istanbul. */
const operatorSearchDate = () => {
  const source = props.net.startedAt || props.net.scheduledAt || props.net.createdAt
  return source ? ISTANBUL_DAY.format(new Date(source)) : getTodayIstanbul()
}

const form = useNetForm({
  branchId: () => props.net.branch?.id,
  searchDate: operatorSearchDate,
  searchSelectedLabel: false,
})
const {
  scheduledTime,
  estimatedDurationMinutes,
  selectedOperator,
  operatorSearch,
  selectedCallSignId,
  manualCallSign,
  isLoadingCallSigns,
  selectedCertificateTemplateId,
  selectedChannelIds,
  isLoadingChannels,
  simplexRows,
} = form

const startedAtFieldValue = computed(() => `${startedAtDate.value}|${startedAtTime.value}`)
const endedAtFieldValue = computed(() => `${endedAtDate.value}|${endedAtTime.value}`)

/** Once a net is started and has a call sign, it can no longer change. */
const callSignLocked = computed(
  () => Boolean(props.net.startedAt && props.net.callSign),
)

// Form validation setup
const validators = {
  name: [
    (_value: string) => name.value.trim() ? true : t('form.validation.required')
  ],
  startedAt: [
    () => {
      const hasAnyValue = Boolean(
        props.net.startedAt || startedAtDate.value || startedAtTime.value,
      )
      if (!hasAnyValue) return true
      return startedAtDate.value && startedAtTime.value
        ? true
        : t('form.validation.required')
    }
  ],
  endedAt: [
    () => {
      const hasAnyValue = Boolean(
        props.net.endedAt || endedAtDate.value || endedAtTime.value,
      )
      if (!hasAnyValue) return true
      return endedAtDate.value && endedAtTime.value
        ? true
        : t('form.validation.required')
    }
  ],
  ...form.validators,
}

const { validateForm, getFieldError, shouldShowError, fieldErrors } = useFormValidation(
  validators,
  {
    name: name,
    startedAt: startedAtFieldValue,
    endedAt: endedAtFieldValue,
    ...form.validatedFields,
  }
)

const errorOf = (fieldName: string) =>
  shouldShowError(fieldName, isSubmitted.value) ? getFieldError(fieldName) : undefined

function scheduledAtToTimeStr(iso: string | null | undefined): string {
  if (!iso) return '20:00'
  const d = new Date(iso)
  const h = d.getHours()
  const m = d.getMinutes()
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function dateTimeToDateStr(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dateTimeToTimeStr(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  const h = String(d.getHours()).padStart(2, '0')
  const m = String(d.getMinutes()).padStart(2, '0')
  return `${h}:${m}`
}

function combineDateAndTime(dateValue: string, timeValue: string): string | undefined {
  if (!dateValue && !timeValue) return undefined
  if (!dateValue || !timeValue) return undefined
  return new Date(`${dateValue}T${timeValue}`).toISOString()
}

watch(() => props.open, async (isOpen) => {
  if (isOpen && props.net) {
    isSubmitted.value = false
    fieldErrors.value = {}
    name.value = props.net.name
    scheduledTime.value = scheduledAtToTimeStr(props.net.scheduledAt)
    estimatedDurationMinutes.value = props.net.estimatedDurationMinutes ?? 30
    startedAtDate.value = dateTimeToDateStr(props.net.startedAt)
    startedAtTime.value = dateTimeToTimeStr(props.net.startedAt)
    endedAtDate.value = dateTimeToDateStr(props.net.endedAt)
    endedAtTime.value = dateTimeToTimeStr(props.net.endedAt)
    selectedOperator.value = props.net.operator
    operatorSearch.value = getOperatorLabel(props.net.operator)
    branchDisplayName.value = props.net.branch?.name || ''
    
    manualCallSign.value = ''
    if (props.net.branchCallSignId) {
      selectedCallSignId.value = props.net.branchCallSignId
    } else if (props.net.callSign) {
      selectedCallSignId.value = CALL_SIGN_MANUAL
      manualCallSign.value = props.net.callSign
    } else {
      selectedCallSignId.value = ''
    }
    
    selectedCertificateTemplateId.value = props.net.certificateTemplateId ?? NO_TEMPLATE_VALUE

    if (props.net.branch?.id) {
      await Promise.all([
        form.loadBranchCallSigns(props.net.branch.id),
        form.loadChannels(props.net.branch.id),
        form.loadCertificateTemplates(props.net.branch.id)
      ])
    }

    selectedChannelIds.value = []

    const simplexFromNet = props.net.communicationChannels
      ?.filter(nc => nc.isSimplexAdHoc && nc.simplexFrequency)
      .map(nc => ({ checked: true, value: (nc.simplexFrequency || '').trim() }))
      .filter(row => row.value) ?? []
    simplexRows.value = [...simplexFromNet, emptySimplexRow()]

    if (props.net.communicationChannels) {
      props.net.communicationChannels.forEach(nc => {
        if (nc.communicationChannelId) {
          selectedChannelIds.value.push(nc.communicationChannelId)
        }
      })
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

  const communicationChannels = form.buildChannelsPayload()
  if (!communicationChannels) return

  if (!selectedOperator.value) {
    return
  }

  isLoading.value = true
  try {
    const baseDate = props.net.scheduledAt
      ? new Date(props.net.scheduledAt)
      : new Date()
    const parts = scheduledTime.value.split(':').map(Number)
    const h = Number.isFinite(parts[0]) ? (parts[0] as number) : 20
    const min = Number.isFinite(parts[1]) ? (parts[1] as number) : 0
    const scheduledAtDate = new Date(baseDate)
    scheduledAtDate.setHours(h, min, 0, 0)

    await api.put(`/net/${props.net.id}`, {
      name: name.value.trim(),
      operatorId: selectedOperator.value.id,
      ...(callSignLocked.value ? {} : form.callSignPayload()),
      communicationChannels,
      startedAt: combineDateAndTime(startedAtDate.value, startedAtTime.value),
      endedAt: combineDateAndTime(endedAtDate.value, endedAtTime.value),
      scheduledAt: scheduledAtDate.toISOString(),
      estimatedDurationMinutes: estimatedDurationMinutes.value ?? 30,
      certificateTemplateId: form.certificateTemplatePayload(),
    })

    toast.success(t('netDetail.netUpdated'))
    emit('updated')
    emit('update:open', false)
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <FormSheet
    :open="open"
    size="sm"
    :title="t('netDetail.editNet')"
    :description="t('netDetail.editNetDescription')"
    :submitting="isLoading"
    :submit-disabled="isLoadingCallSigns || isLoadingChannels"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <FormField id="branch" v-slot="{ field }" :label="t('nets.branch')" :hint="t('nets.branchCannotBeChanged')">
      <Input
        v-bind="field"
        v-model="branchDisplayName"
        type="text"
        readonly
        disabled
        class="cursor-not-allowed"
      />
    </FormField>

    <NetFormFields :form="form" :error="errorOf" :has-branch="!!net.branch" :call-sign-locked="callSignLocked">
      <template #name>
        <FormField id="name" v-slot="{ field }" :label="t('nets.netName')" :error="errorOf('name')">
          <Input v-bind="field" v-model="name" type="text" :placeholder="t('nets.netNamePlaceholder')" />
        </FormField>
      </template>

      <template #after-schedule>
        <!-- One error for a date and time pair, so it is not part of either field. -->
        <div class="grid grid-cols-2 gap-4">
          <FormField id="startedAtDate" v-slot="{ field }" :label="t('nets.startedAtDate')">
            <Input v-bind="field" v-model="startedAtDate" type="date" class="w-full" />
          </FormField>
          <FormField id="startedAtTime" v-slot="{ field }" :label="t('nets.startedAtTime')">
            <Input v-bind="field" v-model="startedAtTime" type="time" class="w-full" />
          </FormField>
        </div>
        <p v-if="errorOf('startedAt')" class="text-xs text-destructive">{{ errorOf('startedAt') }}</p>

        <div class="grid grid-cols-2 gap-4">
          <FormField id="endedAtDate" v-slot="{ field }" :label="t('nets.endedAtDate')">
            <Input v-bind="field" v-model="endedAtDate" type="date" class="w-full" />
          </FormField>
          <FormField id="endedAtTime" v-slot="{ field }" :label="t('nets.endedAtTime')">
            <Input v-bind="field" v-model="endedAtTime" type="time" class="w-full" />
          </FormField>
        </div>
        <p v-if="errorOf('endedAt')" class="text-xs text-destructive">{{ errorOf('endedAt') }}</p>
      </template>
    </NetFormFields>
  </FormSheet>
</template>
