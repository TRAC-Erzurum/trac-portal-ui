<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FormField, FormSheet } from '@/components/shared'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { CallSignInput } from '@/components/ui/call-sign-input'
import { DateTimePicker } from '@/components/ui/date-time-picker'
import { api, type ApiError } from '@/lib/api'
import { translateError } from '@/i18n'
import { isValidCallSignFormat } from '@/lib/callsign'
import { istanbulDay } from '@/lib/istanbul-day'
import { parseUtcInput, toUtcDateInput, toUtcDateTimeInput, utcInputToIso } from '@/lib/local-date-time'
import { useAuthStore } from '@/stores/auth'
import { useFormValidation } from '@/composables'
import {
  ADIF_BANDS,
  DIGITALVOICE_SUBMODES,
  LOGBOOK_MODE_OPTIONS,
  LOGBOOK_MODE_OTHER,
  bandFromFrequency,
  type LogbookModeOption,
} from '@/constants/adif'
import type { CallSignPeriod, CallSignsOverview } from '@/types/call-sign'
import type { LogbookEntryPayload, LogbookEntryResult, LogbookItem } from '@/types/logbook'

const props = defineProps<{
  open: boolean
  /** Null = create mode; otherwise edit this entry. */
  entry?: LogbookItem | null
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'saved': []
}>()

const { t } = useI18n()
const authStore = useAuthStore()

const isEdit = computed(() => !!props.entry)
/** Latest selectable day; refreshed on open so the "now" default stays valid across UTC midnight. */
const today = ref('')
const callSignPeriods = ref<CallSignPeriod[]>([])

const counterpartCallSign = ref('')
/** UTC wall-clock time "YYYY-MM-DDTHH:mm"; sent to the API as an ISO instant. */
const qsoAt = ref('')
const band = ref('')
const frequencyMhz = ref('')
const mode = ref('')
const submode = ref('')
const otherMode = ref('')
const rstSent = ref('')
const rstRcvd = ref('')
const comment = ref('')
const isSubmitting = ref(false)
const isSubmitted = ref(false)

/** Own call sign on the Istanbul day of the QSO, as the API resolves it; the current one when no period covers it. */
const ownCallSign = computed(() => {
  const at = parseUtcInput(qsoAt.value)
  const date = at ? istanbulDay(at) : ''
  const period = date
    ? callSignPeriods.value.find(
      (p) => (p.validFrom === null || p.validFrom <= date) && (p.validTo === null || date <= p.validTo),
    )
    : undefined
  return period?.callSign ?? authStore.user?.operator?.callSign ?? ''
})

async function fetchCallSignPeriods() {
  try {
    callSignPeriods.value = (await api.get<CallSignsOverview>('/user/me/call-signs')).periods
  } catch {
    // The field falls back to the current call sign; the API resolves the stored value anyway.
    callSignPeriods.value = []
  }
}

/** Keep the sheet from focusing its first field (the read-only call sign); focus the panel instead. */
function focusSheet(event: Event) {
  event.preventDefault()
  ;(event.target as HTMLElement | null)?.focus()
}

const showSubmode = computed(() => mode.value === 'DIGITALVOICE')
const showOtherMode = computed(() => mode.value === LOGBOOK_MODE_OTHER)

function modeLabel(option: LogbookModeOption): string {
  return option.label ?? (option.labelKey ? t(option.labelKey) : option.value)
}

function prefillFromEntry(entry: LogbookItem) {
  counterpartCallSign.value = entry.counterpartCallSign ?? ''
  if (entry.qsoAt) {
    const d = new Date(entry.qsoAt)
    if (!Number.isNaN(d.getTime())) qsoAt.value = toUtcDateTimeInput(d)
  }
  band.value = entry.band ?? ''
  frequencyMhz.value = entry.frequencyMhz != null ? String(entry.frequencyMhz) : ''
  rstSent.value = entry.rstSent ?? ''
  rstRcvd.value = entry.rstRcvd ?? ''
  comment.value = entry.comment ?? ''
  const rawMode = entry.mode ?? ''
  // Options with a fixed submode (FT4, PSK31) only match when the stored submode agrees.
  const option = LOGBOOK_MODE_OPTIONS.find(
    (o) => o.value === rawMode && (!o.fixedSubmode || o.fixedSubmode === entry.submode),
  )
  if (option) {
    mode.value = option.value
    if (option.value === 'DIGITALVOICE') submode.value = entry.submode ?? ''
    return
  }
  mode.value = LOGBOOK_MODE_OTHER
  otherMode.value = rawMode
}

function reset() {
  counterpartCallSign.value = ''
  qsoAt.value = ''
  band.value = ''
  frequencyMhz.value = ''
  mode.value = ''
  submode.value = ''
  otherMode.value = ''
  rstSent.value = ''
  rstRcvd.value = ''
  comment.value = ''
  isSubmitted.value = false
}

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    reset()
    today.value = toUtcDateInput(new Date())
    void fetchCallSignPeriods()
    if (props.entry) {
      prefillFromEntry(props.entry)
    } else {
      qsoAt.value = toUtcDateTimeInput(new Date())
    }
  },
)

function onFrequencyInput() {
  const parsed = Number(frequencyMhz.value)
  if (!Number.isFinite(parsed)) return
  const derived = bandFromFrequency(parsed)
  if (derived) band.value = derived
}

function resolveModeAndSubmode(): { mode: string; submode: string | null } {
  if (mode.value === LOGBOOK_MODE_OTHER) {
    return { mode: otherMode.value.trim().toUpperCase(), submode: null }
  }
  if (mode.value === 'DIGITALVOICE') {
    return { mode: 'DIGITALVOICE', submode: submode.value || null }
  }
  const option = LOGBOOK_MODE_OPTIONS.find((o) => o.value === mode.value)
  return { mode: mode.value, submode: option?.fixedSubmode ?? null }
}

function buildPayload(): LogbookEntryPayload {
  const { mode: modeValue, submode: submodeValue } = resolveModeAndSubmode()
  // The number input's v-model can hold a number (not only a string), so normalise before trimming.
  const freqText = String(frequencyMhz.value).trim()
  const freqValue = freqText ? Number(freqText) : null
  const freq = freqValue != null && Number.isFinite(freqValue) ? freqValue : null
  return {
    stationCallSign: null,
    counterpartCallSign: counterpartCallSign.value.trim().toUpperCase(),
    qsoAt: utcInputToIso(qsoAt.value) as string,
    band: band.value || null,
    frequencyMhz: freq,
    mode: modeValue,
    submode: submodeValue,
    rstSent: rstSent.value.trim() || null,
    rstRcvd: rstRcvd.value.trim() || null,
    comment: comment.value.trim() || null,
  }
}

const validators = computed(() => ({
  counterpartCallSign: [
    (value: string) => {
      if (!value.trim()) return t('form.validation.required')
      if (!isValidCallSignFormat(value, { allowSlashes: true })) return t('error.callSignInvalid')
      return true
    },
  ],
  qsoAt: [
    (value: string) => {
      if (!value) return t('form.validation.required')
      const date = parseUtcInput(value)
      if (!date) return t('form.validation.invalid')
      // Minutes are the finest unit here: allow the current minute.
      if (date.getTime() > Date.now() + 60000) return t('error.logbookFutureQso')
      return true
    },
  ],
  mode: [(value: string) => (value ? true : t('form.validation.required'))],
  submode: [
    (value: string) => {
      if (!showSubmode.value) return true
      return value ? true : t('form.validation.required')
    },
  ],
  otherMode: [
    (value: string) => {
      if (!showOtherMode.value) return true
      return value.trim() ? true : t('form.validation.required')
    },
  ],
}))

const { validateForm, getFieldError, shouldShowError } = useFormValidation(
  validators.value,
  { counterpartCallSign, qsoAt, mode, submode, otherMode },
)

const fieldError = (field: string) =>
  shouldShowError(field, isSubmitted.value) ? getFieldError(field) : undefined

async function handleSubmit() {
  isSubmitted.value = true
  if (!validateForm()) return

  isSubmitting.value = true
  try {
    const payload = buildPayload()
    let result: LogbookEntryResult
    if (isEdit.value && props.entry) {
      result = await api.patch<LogbookEntryResult>(`/logbook/${props.entry.id}`, payload)
    } else {
      result = await api.post<LogbookEntryResult>('/logbook', payload)
    }
    if (result.status === 'CONFIRMED') toast.success(t('logbook.toastMatched'))
    else if (result.status === 'NET_VERIFIED') toast.success(t('logbook.toastNetVerified'))
    else toast.success(t('logbook.toastPending'))
    emit('saved')
    emit('update:open', false)
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <FormSheet
    :open="open"
    size="sm"
    :title="isEdit ? t('logbook.editEntryTitle') : t('logbook.addEntryTitle')"
    :description="t('logbook.entryDescription')"
    novalidate
    :submitting="isSubmitting"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
    @open-auto-focus="focusSheet"
  >
    <FormField id="logbook-station" v-slot="{ field }" :label="t('logbook.stationCallSign')">
      <Input v-bind="field" :model-value="ownCallSign" readonly />
    </FormField>

    <FormField
      id="logbook-counterpart"
      v-slot="{ field }"
      :label="t('logbook.counterpartCallSign')"
      required
      :error="fieldError('counterpartCallSign')"
    >
      <CallSignInput
        v-bind="field"
        v-model="counterpartCallSign"
        :placeholder="t('form.callSignPlaceholder')"
      />
    </FormField>

    <FormField id="logbook-qso-at" v-slot="{ id, invalid }" :label="t('logbook.dateTime')" hint="UTC" required :error="fieldError('qsoAt')">
      <DateTimePicker
        :id="id"
        v-model="qsoAt"
        with-time
        :max-date="today"
        :invalid="invalid"
      />
    </FormField>

    <div class="grid gap-4 sm:grid-cols-2">
      <FormField id="logbook-frequency" v-slot="{ field }" :label="t('logbook.frequencyMhz')">
        <Input
          v-bind="field"
          v-model="frequencyMhz"
          type="number"
          step="0.001"
          inputmode="decimal"
          :placeholder="t('logbook.frequencyPlaceholder')"
          @input="onFrequencyInput"
        />
      </FormField>
      <FormField id="logbook-band" v-slot="{ field }" :label="t('logbook.band')">
        <Select v-model="band">
          <SelectTrigger v-bind="field" class="w-full">
            <SelectValue :placeholder="t('common.select')" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="b in ADIF_BANDS" :key="b.value" :value="b.value">
              {{ b.value }}
            </SelectItem>
          </SelectContent>
        </Select>
      </FormField>
    </div>

    <FormField id="logbook-mode" v-slot="{ field }" :label="t('logbook.mode')" required :error="fieldError('mode')">
      <Select v-model="mode">
        <SelectTrigger v-bind="field" class="w-full">
          <SelectValue :placeholder="t('common.select')" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem v-for="opt in LOGBOOK_MODE_OPTIONS" :key="opt.value" :value="opt.value">
            {{ modeLabel(opt) }}
          </SelectItem>
        </SelectContent>
      </Select>
    </FormField>

    <FormField
      v-if="showSubmode"
      id="logbook-submode"
      v-slot="{ field }"
      :label="t('logbook.submode')"
      required
      :error="fieldError('submode')"
    >
      <Select v-model="submode">
        <SelectTrigger v-bind="field" class="w-full">
          <SelectValue :placeholder="t('common.select')" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem v-for="s in DIGITALVOICE_SUBMODES" :key="s" :value="s">
            {{ s }}
          </SelectItem>
        </SelectContent>
      </Select>
    </FormField>

    <FormField
      v-if="showOtherMode"
      id="logbook-other-mode"
      v-slot="{ field }"
      :label="t('logbook.modeOther')"
      required
      :error="fieldError('otherMode')"
    >
      <Input
        v-bind="field"
        v-model="otherMode"
      />
    </FormField>

    <div class="grid gap-4 sm:grid-cols-2">
      <FormField id="logbook-rst-sent" v-slot="{ field }" :label="t('logbook.rstSent')">
        <Input v-bind="field" v-model="rstSent" :placeholder="t('logbook.rstPlaceholder')" />
      </FormField>
      <FormField id="logbook-rst-rcvd" v-slot="{ field }" :label="t('logbook.rstRcvd')">
        <Input v-bind="field" v-model="rstRcvd" :placeholder="t('logbook.rstPlaceholder')" />
      </FormField>
    </div>

    <FormField id="logbook-comment" v-slot="{ field }" :label="t('logbook.comment')">
      <Textarea v-bind="field" v-model="comment" rows="2" class="min-h-16" />
    </FormField>
  </FormSheet>
</template>
