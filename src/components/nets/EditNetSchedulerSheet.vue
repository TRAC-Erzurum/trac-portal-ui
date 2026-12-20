<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Check, X } from 'lucide-vue-next'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import NameTemplateInput from '@/components/nets/NameTemplateInput.vue'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { isValidCallSignFormat } from '@/lib/callsign'
import { useFormValidation } from '@/composables'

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

interface CertificateTemplate {
  id: string
  name: string
  imagePath: string
  elements: unknown[]
}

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

const { t } = useI18n()

const scheduler = ref<Scheduler | null>(null)
const name = ref('')
const scheduledTime = ref('20:00')

const namePreview = computed(() => {
  const s = scheduler.value
  if (!s?.startDate) return name.value.replace(/\{\{[^}]*\}\}/g, '')
  const branchName = s.branch?.name ?? ''
  const branchCallsign = branchCallSignDisplay.value
  const date = new Date(s.startDate + 'T12:00:00')
  const day = String(date.getDate()).padStart(2, '0')
  const month = date.toLocaleDateString('tr-TR', { month: 'long' })
  const year = String(date.getFullYear())
  const dayOfWeek = date.toLocaleDateString('tr-TR', { weekday: 'long' })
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
const isSubmitted = ref(false)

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

const { validateForm, getFieldError, shouldShowError, fieldErrors } = useFormValidation(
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
    isSubmitted.value = false
    fieldErrors.value = {}
    loadScheduler()
  } else {
    scheduler.value = null
  }
})

async function handleSubmit() {
  isSubmitted.value = true

  // Validate form
  const isFormValid = validateForm()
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
    toast.success(t('common.save'))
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
  <Sheet :open="open" @update:open="emit('update:open', $event)">
    <SheetContent class="sm:max-w-md overflow-y-auto px-4 sm:px-6">
      <SheetHeader>
        <SheetTitle>{{ t('scheduler.edit') }}</SheetTitle>
        <SheetDescription>{{ t('scheduler.editDescription') }}</SheetDescription>
      </SheetHeader>

      <div v-if="isLoadingDetail" class="py-6 text-sm text-muted-foreground">
        {{ t('common.loading') }}
      </div>

      <template v-else-if="scheduler">
        <form @submit.prevent="handleSubmit" class="space-y-6 py-2 px-1">
          <div class="space-y-2">
            <Label for="branch">{{ t('nets.branch') }}</Label>
            <Input
              id="branch"
              :model-value="branchDisplayName"
              type="text"
              disabled
              class="w-full bg-muted"
            />
          </div>

          <div class="space-y-2">
            <Label for="callSign">{{ t('nets.branchCallSign') }}</Label>
            <Select v-model="selectedCallSignId" :disabled="!branchDisplayName || isLoadingCallSigns">
              <SelectTrigger
                id="callSign"
                class="w-full"
                :class="shouldShowError('callSign', isSubmitted) ? 'border-destructive' : ''"
              >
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

          <div class="space-y-2">
            <Label for="name">{{ t('nets.nameTemplate') }}</Label>
            <NameTemplateInput
              id="name"
              v-model="name"
              :placeholder-keys="SCHEDULER_PLACEHOLDER_KEYS"
              :class="shouldShowError('name', isSubmitted) ? 'border-destructive' : ''"
            />
            <p v-if="shouldShowError('name', isSubmitted)" class="text-xs text-destructive">
              {{ getFieldError('name') }}
            </p>
            <p class="text-xs text-muted-foreground break-words whitespace-normal min-w-0">
              {{ t('nets.namePreview') }}: {{ namePreview }}
            </p>
          </div>

          <div v-if="certificateTemplates.length > 0" class="space-y-2">
            <Label for="certificateTemplate">{{ t('certificates.template') }}</Label>
            <Select v-model="selectedCertificateTemplateId" :disabled="isLoadingCertificateTemplates">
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
            <Label for="startDate">{{ t('scheduler.startDate') }}</Label>
            <Input
              id="startDate"
              :model-value="scheduler.startDate"
              type="date"
              disabled
              class="w-full bg-muted"
            />
            <p class="text-xs text-muted-foreground">{{ t('error.schedulerStartDateImmutable') }}</p>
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

          <div v-if="recurrence !== 'one_time'" class="space-y-2">
            <Label for="endDate">{{ t('scheduler.endDate') }}</Label>
            <Input id="endDate" v-model="endDate" type="date" class="w-full" />
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div class="space-y-2">
              <Label for="scheduledTime">{{ t('nets.scheduledTime') }}</Label>
              <Input id="scheduledTime" v-model="scheduledTime" type="time" class="w-full" />
            </div>
            <div class="space-y-2">
              <Label for="estimatedDuration">{{ t('nets.estimatedDuration') }}</Label>
              <div class="flex items-center gap-2">
                <Input id="estimatedDuration" v-model.number="estimatedDurationMinutes" type="number" min="1" max="480" class="w-full" />
                <span class="text-sm text-muted-foreground shrink-0">{{ t('nets.minutes') }}</span>
              </div>
            </div>
          </div>

          <div class="trac-sheet-actions">
            <Button type="button" variant="outline" class="trac-sheet-btn" @click="emit('update:open', false)">
              <X class="h-4 w-4 mr-2" />
              {{ t('common.cancel') }}
            </Button>
            <Button type="submit" class="trac-sheet-btn" :disabled="isLoading">
              <Check class="h-4 w-4 mr-2" />
              {{ t('common.save') }}
            </Button>
          </div>
        </form>
      </template>
    </SheetContent>
  </Sheet>
</template>
