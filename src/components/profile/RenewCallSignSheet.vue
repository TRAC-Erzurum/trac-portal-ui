<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { FormField, FormSheet } from '@/components/shared'
import { CallSignInput } from '@/components/ui/call-sign-input'
import { Input } from '@/components/ui/input'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { isValidCallSignFormat } from '@/lib/callsign'
import { type CallSignPreview, todayInIstanbul } from '@/types/call-sign'

defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'updated': []
}>()

const { t } = useI18n()
const today = todayInIstanbul()

const callSign = ref('')
const oldValidTo = ref('')
const newValidFrom = ref('')
const oldEdited = ref(false)
const newEdited = ref(false)
const isSubmitted = ref(false)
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

const dateError = computed(() => {
  if (!oldValidTo.value || !newValidFrom.value) return ''
  if (oldValidTo.value > today || newValidFrom.value > today) return t('error.callSignFutureDate')
  if (newValidFrom.value < oldValidTo.value) return t('error.callSignDateOrder')
  return ''
})

const oldValidToError = computed(() =>
  isSubmitted.value && !oldValidTo.value ? t('form.validation.required') : '',
)
const newValidFromError = computed(() =>
  isSubmitted.value && !newValidFrom.value ? t('form.validation.required') : dateError.value,
)

const canSubmit = computed(() =>
  isValidCallSignFormat(callSign.value, { allowSlashes: false }) &&
  !!oldValidTo.value &&
  !!newValidFrom.value &&
  !dateError.value,
)

// Setting one date fills the other until the other one is edited by hand.
function onOldValidToChange(value: string | number) {
  oldValidTo.value = String(value)
  oldEdited.value = true
  if (!newEdited.value) newValidFrom.value = oldValidTo.value
}

function onNewValidFromChange(value: string | number) {
  newValidFrom.value = String(value)
  newEdited.value = true
  if (!oldEdited.value) oldValidTo.value = newValidFrom.value
}

let previewSeq = 0
watch([callSign, newValidFrom], async ([value, from]) => {
  const seq = ++previewSeq
  const plain = value.trim()
  if (!plain || !from || from > today || !isValidCallSignFormat(plain, { allowSlashes: false })) {
    preview.value = null
    return
  }
  try {
    const query = new URLSearchParams({ type: 'renewal', callSign: plain, from })
    const result = await api.get<CallSignPreview>(`/user/me/call-sign-requests/preview?${query.toString()}`)
    if (seq === previewSeq) preview.value = result
  } catch {
    if (seq === previewSeq) preview.value = null
  }
})

function resetForm() {
  callSign.value = ''
  oldValidTo.value = ''
  newValidFrom.value = ''
  oldEdited.value = false
  newEdited.value = false
  isSubmitted.value = false
  preview.value = null
  previewSeq++
}

function handleOpenChange(isOpen: boolean) {
  if (!isOpen) resetForm()
  emit('update:open', isOpen)
}

async function handleSubmit() {
  isSubmitted.value = true
  if (callSignError.value || !canSubmit.value) return
  if (isLoading.value) return

  isLoading.value = true
  try {
    await api.post('/user/me/call-sign-requests', {
      type: 'renewal',
      callSign: callSign.value.trim(),
      oldValidTo: oldValidTo.value,
      newValidFrom: newValidFrom.value,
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
    :title="t('account.renewCallSign')"
    :description="t('account.renewCallSignDesc')"
    body-class="space-y-6"
    :submit-label="t('account.sendRequest')"
    :submitting-label="t('common.loading')"
    :submitting="isLoading"
    @update:open="handleOpenChange"
    @submit="handleSubmit"
  >
    <FormField
      id="renewCallSign"
      v-slot="{ field }"
      :label="t('account.newCallSign')"
      required
      :error="callSignError"
    >
      <CallSignInput v-bind="field" v-model="callSign" />
    </FormField>

    <FormField
      id="renewOldValidTo"
      v-slot="{ field }"
      :label="t('account.currentCallSignEndDate')"
      required
      :error="oldValidToError"
    >
      <Input
        v-bind="field"
        type="date"
        :max="today"
        :model-value="oldValidTo"
        class="w-full h-10 block"
        @update:model-value="onOldValidToChange"
      />
    </FormField>

    <FormField
      id="renewNewValidFrom"
      v-slot="{ field }"
      :label="t('account.newCallSignStartDate')"
      required
      :error="newValidFromError"
    >
      <Input
        v-bind="field"
        type="date"
        :max="today"
        :model-value="newValidFrom"
        class="w-full h-10 block"
        @update:model-value="onNewValidFromChange"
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
  </FormSheet>
</template>
