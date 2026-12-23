<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FormField, FormSheet } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { CallSignInput } from '@/components/ui/call-sign-input'
import { Input } from '@/components/ui/input'
import { useFormValidation } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { isValidCallSignFormat } from '@/lib/callsign'
import { type CallSignPreview, todayInIstanbul } from '@/types/call-sign'

const props = defineProps<{
  open: boolean
  /** Start of the current call sign period (YYYY-MM-DD), null when open-ended. */
  currentValidFrom: string | null
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'updated': []
}>()

const { t } = useI18n()
const today = todayInIstanbul()

type Step = 'callSign' | 'dates'

const step = ref<Step>('callSign')
const callSign = ref('')
const validFrom = ref('')
const validTo = ref('')
const isLoading = ref(false)
const preview = ref<CallSignPreview | null>(null)

const callSignStep = useFormValidation(
  {
    callSign: [
      (value: string) => !!value.trim() || t('form.validation.required'),
      (value: string) =>
        isValidCallSignFormat(value.trim(), { allowSlashes: false }) || t('error.callSignPlainOnly'),
    ],
  },
  { callSign },
)
const datesStep = useFormValidation(
  {
    validFrom: [(value: string) => !!value || t('form.validation.required')],
    validTo: [(value: string) => !!value || t('form.validation.required')],
  },
  { validFrom, validTo },
)

const validToMax = computed(() => {
  if (props.currentValidFrom && props.currentValidFrom < today) return props.currentValidFrom
  return today
})

const dateError = computed(() => {
  if (!validFrom.value || !validTo.value) return ''
  if (validFrom.value > today || validTo.value > today) return t('error.callSignFutureDate')
  if (validFrom.value > validTo.value) return t('error.callSignDateOrder')
  if (props.currentValidFrom && validTo.value > props.currentValidFrom) {
    return t('account.formerEndAfterCurrent')
  }
  return ''
})

async function fetchPreview(query: Record<string, string>): Promise<CallSignPreview | null> {
  try {
    const params = new URLSearchParams({ type: 'historical', ...query })
    return await api.get<CallSignPreview>(`/user/me/call-sign-requests/preview?${params.toString()}`)
  } catch {
    return null
  }
}

// Bumped by resetForm and by call sign changes, so a late "Devam" response is ignored.
let continueSeq = 0

function cancelPendingContinue() {
  continueSeq++
  isLoading.value = false
}

watch(callSign, cancelPendingContinue)

async function handleContinue() {
  if (!callSignStep.submitForm()) return

  const seq = ++continueSeq
  const plain = callSign.value.trim()
  isLoading.value = true
  try {
    const result = await fetchPreview({ callSign: plain })
    if (seq !== continueSeq || callSign.value.trim() !== plain) return
    validFrom.value = result?.firstDate ?? ''
    validTo.value = result?.lastDate ?? ''
    step.value = 'dates'
  } finally {
    if (seq === continueSeq) isLoading.value = false
  }
}

let previewSeq = 0
watch(
  [step, callSign, validFrom, validTo],
  async ([currentStep, value, from, to]) => {
    const seq = ++previewSeq
    const plain = value.trim()
    if (currentStep !== 'dates' || !plain || !isValidCallSignFormat(plain, { allowSlashes: false })) {
      preview.value = null
      return
    }
    const query: Record<string, string> = { callSign: plain }
    if (from) query.from = from
    if (to) query.to = to
    const result = await fetchPreview(query)
    if (seq === previewSeq) preview.value = result
  },
)

function onValidFromChange(value: string | number) {
  validFrom.value = String(value)
}

function onValidToChange(value: string | number) {
  validTo.value = String(value)
}

function resetForm() {
  step.value = 'callSign'
  callSign.value = ''
  validFrom.value = ''
  validTo.value = ''
  callSignStep.resetValidation()
  datesStep.resetValidation()
  preview.value = null
  previewSeq++
  cancelPendingContinue()
}

function handleOpenChange(isOpen: boolean) {
  if (!isOpen) resetForm()
  emit('update:open', isOpen)
}

async function handleSubmit() {
  if (step.value === 'callSign') {
    await handleContinue()
    return
  }
  if (!datesStep.submitForm() || dateError.value || isLoading.value) return

  isLoading.value = true
  try {
    await api.post('/user/me/call-sign-requests', {
      type: 'historical',
      callSign: callSign.value.trim(),
      validFrom: validFrom.value,
      validTo: validTo.value,
    })

    toast.success(t('account.requestSent'))
    emit('updated')
    emit('update:open', false)
    resetForm()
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
    :title="t('account.addFormerCallSign')"
    :description="t('account.addFormerCallSignDesc')"
    body-class="space-y-6"
    :submitting="isLoading"
    @update:open="handleOpenChange"
    @submit="handleSubmit"
  >
    <FormField
      v-if="step === 'callSign'"
      id="formerCallSign"
      v-slot="{ field }"
      :label="t('account.callSignField')"
      required
      :error="callSignStep.errorOf('callSign')"
      @blur="callSignStep.touchField('callSign')"
    >
      <CallSignInput v-bind="field" v-model="callSign" />
    </FormField>

    <template v-else>
      <FormField
        id="formerValidFrom"
        v-slot="{ field }"
        :label="t('account.formerStartDate')"
        required
        :error="datesStep.errorOf('validFrom')"
        @blur="datesStep.touchField('validFrom')"
      >
        <Input
          v-bind="field"
          type="date"
          :max="today"
          :model-value="validFrom"
          class="w-full h-10 block"
          @update:model-value="onValidFromChange"
        />
      </FormField>

      <FormField
        id="formerValidTo"
        v-slot="{ field }"
        :label="t('account.formerEndDate')"
        required
        :error="datesStep.errorOf('validTo') || dateError || undefined"
        @blur="datesStep.touchField('validTo')"
      >
        <Input
          v-bind="field"
          type="date"
          :max="validToMax"
          :model-value="validTo"
          class="w-full h-10 block"
          @update:model-value="onValidToChange"
        />
      </FormField>

      <div v-if="preview" class="space-y-1 text-sm">
        <p v-if="preview.recordCount > 0" class="text-muted-foreground">
          {{ t('account.recordsFound', { count: preview.recordCount }) }}
        </p>
        <p v-if="preview.conflict" class="text-warning-strong">
          {{ t('error.callSignRequestConflict') }}
        </p>
      </div>
    </template>

    <!-- Own footer: it has a Back button, and Cancel stays usable while the preview loads. -->
    <template #footer="{ cancel }">
      <Button
        v-if="step === 'dates'"
        type="button"
        variant="outline"
        class="trac-sheet-btn mr-auto"
        @click="step = 'callSign'"
      >
        {{ t('common.back') }}
      </Button>
      <Button type="button" variant="outline" class="trac-sheet-btn" @click="cancel">
        {{ t('common.cancel') }}
      </Button>
      <Button type="submit" variant="default" class="trac-sheet-btn" :loading="isLoading">
        {{ step === 'callSign' ? t('account.continue') : t('account.sendRequest') }}
      </Button>
    </template>
  </FormSheet>
</template>
