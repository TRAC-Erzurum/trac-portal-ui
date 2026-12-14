<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-vue-next'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { CallSignInput } from '@/components/ui/call-sign-input'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
const isSubmitted = ref(false)
const datesSubmitted = ref(false)
const isLoading = ref(false)
const preview = ref<CallSignPreview | null>(null)

const callSignError = computed(() => {
  if (!isSubmitted.value) return ''
  const value = callSign.value.trim()
  if (!value) return t('form.validation.required')
  if (!isValidCallSignFormat(value, { allowSlashes: false })) {
    return t('error.callSignPlainOnly')
  }
  return ''
})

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

const canSubmit = computed(() => !!validFrom.value && !!validTo.value && !dateError.value)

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
  isSubmitted.value = true
  if (callSignError.value) return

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
  isSubmitted.value = false
  datesSubmitted.value = false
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
  datesSubmitted.value = true
  if (!canSubmit.value || isLoading.value) return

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
  <Sheet :open="open" @update:open="handleOpenChange">
    <SheetContent class="sm:max-w-md overflow-y-auto px-4 sm:px-6">
      <SheetHeader>
        <SheetTitle>{{ t('account.addFormerCallSign') }}</SheetTitle>
        <SheetDescription>{{ t('account.addFormerCallSignDesc') }}</SheetDescription>
      </SheetHeader>

      <form @submit.prevent="handleSubmit" class="space-y-6 pb-6">
        <template v-if="step === 'callSign'">
          <div class="space-y-2">
            <Label for="formerCallSign">{{ t('account.callSignField') }} {{ t('form.required') }}</Label>
            <CallSignInput
              id="formerCallSign"
              v-model="callSign"
              :class="callSignError ? 'border-destructive' : ''"
            />
            <p v-if="callSignError" class="text-xs text-destructive">{{ callSignError }}</p>
          </div>
        </template>

        <template v-else>
          <div class="space-y-2">
            <Label for="formerValidFrom">{{ t('account.formerStartDate') }} {{ t('form.required') }}</Label>
            <Input
              id="formerValidFrom"
              type="date"
              :max="today"
              :model-value="validFrom"
              class="w-full h-10 block"
              @update:model-value="onValidFromChange"
            />
            <p v-if="datesSubmitted && !validFrom" class="text-xs text-destructive">{{ t('form.validation.required') }}</p>
          </div>

          <div class="space-y-2">
            <Label for="formerValidTo">{{ t('account.formerEndDate') }} {{ t('form.required') }}</Label>
            <Input
              id="formerValidTo"
              type="date"
              :max="validToMax"
              :model-value="validTo"
              class="w-full h-10 block"
              @update:model-value="onValidToChange"
            />
            <p v-if="datesSubmitted && !validTo" class="text-xs text-destructive">{{ t('form.validation.required') }}</p>
            <p v-else-if="dateError" class="text-xs text-destructive">{{ dateError }}</p>
          </div>

          <div v-if="preview" class="space-y-1 text-sm">
            <p v-if="preview.recordCount > 0" class="text-muted-foreground">
              {{ t('account.recordsFound', { count: preview.recordCount }) }}
            </p>
            <p v-if="preview.conflict" class="text-amber-600 dark:text-amber-400">
              {{ t('error.callSignRequestConflict') }}
            </p>
          </div>
        </template>

        <div class="trac-sheet-actions">
          <Button
            v-if="step === 'dates'"
            type="button"
            variant="outline"
            class="trac-sheet-btn"
            @click="step = 'callSign'"
          >
            <ArrowLeft class="h-4 w-4 mr-2" />
            {{ t('common.back') }}
          </Button>
          <Button type="button" variant="outline" class="trac-sheet-btn" @click="handleOpenChange(false)">
            <X class="h-4 w-4 mr-2" />
            {{ t('common.cancel') }}
          </Button>
          <Button type="submit" variant="outline" class="trac-sheet-btn" :disabled="isLoading">
            <template v-if="step === 'callSign'">
              <ArrowRight class="h-4 w-4 mr-2" />
              {{ isLoading ? t('common.loading') : t('account.continue') }}
            </template>
            <template v-else>
              <Check class="h-4 w-4 mr-2" />
              {{ isLoading ? t('common.loading') : t('account.sendRequest') }}
            </template>
          </Button>
        </div>
      </form>
    </SheetContent>
  </Sheet>
</template>
