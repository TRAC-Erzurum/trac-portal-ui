<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Check, X } from 'lucide-vue-next'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { CallSignInput } from '@/components/ui/call-sign-input'
import { DateTimePicker } from '@/components/ui/date-time-picker'
import { api, type ApiError } from '@/lib/api'
import { translateError } from '@/i18n'
import { isValidCallSignFormat } from '@/lib/callsign'
import { localInputToIso, parseLocalInput, toLocalDateInput, toLocalDateTimeInput } from '@/lib/local-date-time'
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
const today = computed(() => toLocalDateInput(new Date()))
const ownCallSign = computed(() => authStore.user?.operator?.callSign ?? '')

const counterpartCallSign = ref('')
/** Local wall-clock time "YYYY-MM-DDTHH:mm"; sent to the API as an ISO instant. */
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

const showSubmode = computed(() => mode.value === 'DIGITALVOICE')
const showOtherMode = computed(() => mode.value === LOGBOOK_MODE_OTHER)

function modeLabel(option: LogbookModeOption): string {
  return option.label ?? (option.labelKey ? t(option.labelKey) : option.value)
}

function prefillFromEntry(entry: LogbookItem) {
  counterpartCallSign.value = entry.counterpartCallSign ?? ''
  if (entry.qsoAt) {
    const d = new Date(entry.qsoAt)
    if (!Number.isNaN(d.getTime())) qsoAt.value = toLocalDateTimeInput(d)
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
    if (props.entry) {
      prefillFromEntry(props.entry)
    } else {
      qsoAt.value = toLocalDateTimeInput(new Date())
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
  const freqValue = frequencyMhz.value.trim() ? Number(frequencyMhz.value) : null
  const freq = freqValue != null && Number.isFinite(freqValue) ? freqValue : null
  return {
    stationCallSign: null,
    counterpartCallSign: counterpartCallSign.value.trim().toUpperCase(),
    qsoAt: localInputToIso(qsoAt.value) as string,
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
      const date = parseLocalInput(value)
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

function close() {
  emit('update:open', false)
}
</script>

<template>
  <Sheet :open="open" @update:open="emit('update:open', $event)">
    <SheetContent class="sm:max-w-md overflow-y-auto px-4 sm:px-6">
      <SheetHeader>
        <SheetTitle>{{ isEdit ? t('logbook.editEntryTitle') : t('logbook.addEntryTitle') }}</SheetTitle>
        <SheetDescription>{{ t('logbook.entryDescription') }}</SheetDescription>
      </SheetHeader>

      <form novalidate class="space-y-4 py-4 px-1" @submit.prevent="handleSubmit">
        <div class="space-y-2">
          <Label for="logbook-station">{{ t('logbook.stationCallSign') }}</Label>
          <Input id="logbook-station" :model-value="ownCallSign" readonly disabled />
        </div>

        <div class="space-y-2">
          <Label for="logbook-counterpart">{{ t('logbook.counterpartCallSign') }}</Label>
          <CallSignInput
            id="logbook-counterpart"
            v-model="counterpartCallSign"
            :placeholder="t('form.callSignPlaceholder')"
            :class="shouldShowError('counterpartCallSign', isSubmitted) ? 'border-destructive' : ''"
          />
          <p v-if="shouldShowError('counterpartCallSign', isSubmitted)" class="text-xs text-destructive">
            {{ getFieldError('counterpartCallSign') }}
          </p>
        </div>

        <div class="space-y-2">
          <Label for="logbook-qso-at">{{ t('logbook.dateTime') }}</Label>
          <DateTimePicker
            id="logbook-qso-at"
            v-model="qsoAt"
            with-time
            :max-date="today"
            :invalid="shouldShowError('qsoAt', isSubmitted)"
          />
          <p v-if="shouldShowError('qsoAt', isSubmitted)" class="text-xs text-destructive">
            {{ getFieldError('qsoAt') }}
          </p>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-2">
            <Label for="logbook-frequency">{{ t('logbook.frequencyMhz') }}</Label>
            <Input
              id="logbook-frequency"
              v-model="frequencyMhz"
              type="number"
              step="0.001"
              inputmode="decimal"
              :placeholder="t('logbook.frequencyPlaceholder')"
              @input="onFrequencyInput"
            />
          </div>
          <div class="space-y-2">
            <Label for="logbook-band">{{ t('logbook.band') }}</Label>
            <Select v-model="band">
              <SelectTrigger id="logbook-band" class="w-full">
                <SelectValue :placeholder="t('common.select')" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="b in ADIF_BANDS" :key="b.value" :value="b.value">
                  {{ b.value }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div class="space-y-2">
          <Label for="logbook-mode">{{ t('logbook.mode') }}</Label>
          <Select v-model="mode">
            <SelectTrigger id="logbook-mode" class="w-full"
              :class="shouldShowError('mode', isSubmitted) ? 'border-destructive' : ''">
              <SelectValue :placeholder="t('common.select')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="opt in LOGBOOK_MODE_OPTIONS" :key="opt.value" :value="opt.value">
                {{ modeLabel(opt) }}
              </SelectItem>
            </SelectContent>
          </Select>
          <p v-if="shouldShowError('mode', isSubmitted)" class="text-xs text-destructive">
            {{ getFieldError('mode') }}
          </p>
        </div>

        <div v-if="showSubmode" class="space-y-2">
          <Label for="logbook-submode">{{ t('logbook.submode') }}</Label>
          <Select v-model="submode">
            <SelectTrigger id="logbook-submode" class="w-full"
              :class="shouldShowError('submode', isSubmitted) ? 'border-destructive' : ''">
              <SelectValue :placeholder="t('common.select')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="s in DIGITALVOICE_SUBMODES" :key="s" :value="s">
                {{ s }}
              </SelectItem>
            </SelectContent>
          </Select>
          <p v-if="shouldShowError('submode', isSubmitted)" class="text-xs text-destructive">
            {{ getFieldError('submode') }}
          </p>
        </div>

        <div v-if="showOtherMode" class="space-y-2">
          <Label for="logbook-other-mode">{{ t('logbook.modeOther') }}</Label>
          <Input
            id="logbook-other-mode"
            v-model="otherMode"
            :class="shouldShowError('otherMode', isSubmitted) ? 'border-destructive' : ''"
          />
          <p v-if="shouldShowError('otherMode', isSubmitted)" class="text-xs text-destructive">
            {{ getFieldError('otherMode') }}
          </p>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-2">
            <Label for="logbook-rst-sent">{{ t('logbook.rstSent') }}</Label>
            <Input id="logbook-rst-sent" v-model="rstSent" :placeholder="t('logbook.rstPlaceholder')" />
          </div>
          <div class="space-y-2">
            <Label for="logbook-rst-rcvd">{{ t('logbook.rstRcvd') }}</Label>
            <Input id="logbook-rst-rcvd" v-model="rstRcvd" :placeholder="t('logbook.rstPlaceholder')" />
          </div>
        </div>

        <div class="space-y-2">
          <Label for="logbook-comment">
            {{ t('logbook.comment') }}
            <span class="font-normal text-muted-foreground">({{ t('form.optionalLabel') }})</span>
          </Label>
          <Textarea id="logbook-comment" v-model="comment" rows="2" class="min-h-16" />
        </div>

        <div class="trac-sheet-actions">
          <Button type="button" variant="outline" class="trac-sheet-btn" :disabled="isSubmitting" @click="close">
            <X class="h-4 w-4 mr-2" />
            {{ t('common.cancel') }}
          </Button>
          <Button type="submit" class="trac-sheet-btn" :disabled="isSubmitting">
            <Check class="h-4 w-4 mr-2" />
            {{ isSubmitting ? t('common.saving') : t('common.save') }}
          </Button>
        </div>
      </form>
    </SheetContent>
  </Sheet>
</template>
