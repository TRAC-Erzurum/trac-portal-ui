<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Check, Search, X } from 'lucide-vue-next'
import CertificateTemplatePicker from '@/components/certificates/CertificateTemplatePicker.vue'
import type { CertificateValues } from '@/components/certificates/certificate-fields'
import { FormField, IconButton } from '@/components/shared'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { formatCommunicationChannelLabel } from '@/lib/formatters'
import {
  CALL_SIGN_MANUAL,
  NO_TEMPLATE_VALUE,
  emptySimplexRow,
  type NetForm,
} from '@/components/nets/useNetForm'

/** Fields shared by `CreateNetSheet` and `EditNetSheet`, from the call sign to the channels. */
const props = defineProps<{
  /** Return value of `useNetForm()`. It must stay the same object for the life of the component. */
  form: NetForm
  /** Error text of a field, once it should be shown. */
  error: (fieldName: string) => string | undefined
  /** Marks a field as touched when it loses focus, so its error shows. */
  touch?: (fieldName: string) => void
  /** A branch is chosen, so its call signs, templates and channels apply. */
  hasBranch: boolean
  /** The call sign can no longer change. */
  callSignLocked?: boolean
  branchId?: string
  branchName?: string
  /** Shown in the certificate preview. Left out while the name is a template. */
  netName?: string
  /** `YYYY-MM-DD`, shown in the certificate preview. Left out while there is no single date. */
  netDate?: string
}>()

defineSlots<{
  /** Name field */
  name: () => unknown
  /** Extra fields below the scheduled time and duration */
  'after-schedule'?: () => unknown
}>()

const { t } = useI18n()

const {
  scheduledTime,
  estimatedDurationMinutes,
  selectedOperator,
  operatorSearch,
  operatorSuggestions,
  isSearchingOperators,
  showOperatorDropdown,
  selectOperator,
  clearOperator,
  branchCallSigns,
  selectedCallSignId,
  manualCallSign,
  isManualCallSign,
  isLoadingCallSigns,
  certificateTemplates,
  selectedCertificateTemplateId,
  isLoadingCertificateTemplates,
  loadCertificateTemplates,
  channels,
  selectedChannelIds,
  isLoadingChannels,
  simplexRows,
} = props.form

/** The picker uses `''` for no template, the form keeps `NO_TEMPLATE_VALUE`. */
const pickerTemplateId = computed({
  get: () =>
    selectedCertificateTemplateId.value === NO_TEMPLATE_VALUE ? '' : selectedCertificateTemplateId.value,
  set: (value) => { selectedCertificateTemplateId.value = value || NO_TEMPLATE_VALUE },
})

const branchCallSign = computed(() =>
  isManualCallSign.value
    ? manualCallSign.value.trim()
    : branchCallSigns.value.find((cs) => cs.id === selectedCallSignId.value)?.callSign ?? '',
)

const certificateValues = computed<CertificateValues>(() => {
  const [year, month, day] = props.netDate?.split('-') ?? []
  // Same format as the date on the PDF.
  const date = day ? `${day} ${month} ${year}` : ''
  const name = props.netName?.trim() ?? ''
  const values = {
    event_name: name,
    net_name: name,
    branch_name: props.branchName ?? '',
    branch_callsign: branchCallSign.value,
    net_date: date,
    event_date: date,
  }
  // Unknown values keep their field label.
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value))
})

const reloadTemplates = async () => {
  if (props.branchId) await loadCertificateTemplates(props.branchId)
}

const toggleChannel = (channelId: string, checked: boolean) => {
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
    simplexRows.value.push(emptySimplexRow())
  }
}

const handleSimplexBlur = (index: number) => {
  const row = simplexRows.value[index]
  if (!row) return
  if (!row.value.trim()) {
    simplexRows.value.splice(index, 1)
    ensureOneEmptySimplexRow()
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
</script>

<template>
  <div class="space-y-6">
  <div class="space-y-4">
  <FormField
    id="callSign"
    v-slot="{ field }"
    :label="t('nets.branchCallSign')"
    required
    :error="error('callSign')"
    @blur="touch?.('callSign')"
  >
    <Select v-model="selectedCallSignId" :disabled="!hasBranch || isLoadingCallSigns || callSignLocked">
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
      v-if="isManualCallSign"
      id="callSignManual"
      :model-value="manualCallSign"
      :placeholder="t('nets.callSignManualPlaceholder')"
      :disabled="callSignLocked"
      @update:model-value="manualCallSign = String($event).toUpperCase()"
    />
    <p v-if="!hasBranch && !callSignLocked" class="text-xs text-muted-foreground">{{ t('nets.selectBranchFirst') }}</p>
      <p v-if="callSignLocked" class="text-xs text-warning-strong">
      {{ t('nets.callSignLockedHint') }}
    </p>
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
      :branch-id="branchId ?? ''"
      context="net"
      :reload="reloadTemplates"
      allow-none
      :known-values="certificateValues"
      :branch-name="branchName"
      :branch-call-sign="branchCallSign"
      :disabled="!hasBranch"
      :loading="isLoadingCertificateTemplates"
    />
  </FormField>

  <slot name="name" />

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

  <slot name="after-schedule" />

  <FormField
    id="operator"
    v-slot="{ field }"
    :label="t('nets.operator')"
    required
    :error="error('operator')"
    :hint="operatorSearch && operatorSearch.length < 2 ? t('nets.minSearchChars') : undefined"
    @blur="touch?.('operator')"
  >
    <div class="relative">
      <Search class="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        v-bind="field"
        v-model="operatorSearch"
        type="text"
        :placeholder="t('nets.searchOperatorPlaceholder')"
        class="pl-9 pr-9"
        @focus="showOperatorDropdown = operatorSearch.length >= 2"
      />
      <IconButton
        v-if="operatorSearch"
        :label="t('common.clear')"
        size="icon-xs"
        class="absolute right-2 top-1/2 -translate-y-1/2"
        @click="clearOperator"
      >
        <X class="size-4" />
      </IconButton>

      <div
        v-if="showOperatorDropdown && (operatorSuggestions.length > 0 || isSearchingOperators)"
        class="absolute left-0 right-0 top-full z-50 mt-1 max-h-48 overflow-y-auto rounded-lg border bg-background shadow-md"
      >
        <div v-if="isSearchingOperators" class="p-3">
          <Skeleton class="h-4 w-40" />
        </div>
        <template v-else>
          <button
            v-for="op in operatorSuggestions"
            :key="op.id"
            type="button"
            class="flex w-full items-center gap-2 p-3 text-left transition-colors hover:bg-muted/50"
            @click="selectOperator(op)"
          >
            <div class="min-w-0 flex-1">
              <div class="font-medium">{{ op.matchedFormerCallSign ? t('operators.didYouMean', { callSign: op.callSign }) : op.callSign }}</div>
              <div v-if="op.user?.fullName || op.fullName" class="truncate text-sm text-muted-foreground">
                {{ op.user?.fullName || op.fullName }}
              </div>
            </div>
            <Check v-if="selectedOperator?.id === op.id" class="size-4 flex-shrink-0 text-primary" />
          </button>
        </template>
      </div>
    </div>
  </FormField>
  </div>

  <FormField
    group
    required
    class="space-y-3"
    label-class="text-sm font-medium text-muted-foreground"
    :label="t('nets.communicationChannelSection')"
    :error="error('channels')"
    @blur="touch?.('channels')"
  >
    <div v-if="isLoadingChannels" class="space-y-3 py-2">
      <div v-for="n in 3" :key="n" class="flex items-center gap-2">
        <Skeleton class="size-4 rounded-sm" />
        <Skeleton class="h-4 w-48" />
      </div>
    </div>
    <template v-else>
      <p v-if="channels.length === 0 && hasBranch" class="-mx-2 py-1 text-sm text-muted-foreground">
        {{ t('nets.noInfrastructureAvailable') }}
      </p>
      <div v-else-if="channels.length > 0" class="space-y-2">
        <label
          v-for="ch in channels"
          :key="ch.id"
          class="-mx-2 -my-1.5 flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted/50"
        >
          <Checkbox
            :model-value="selectedChannelIds.includes(ch.id)"
            @update:model-value="toggleChannel(ch.id, $event === true)"
          />
          <span class="text-sm font-medium">{{ formatCommunicationChannelLabel({ communicationChannel: ch }) }}</span>
          <span class="ml-auto text-xs text-muted-foreground">{{ t(`communicationChannels.types.${ch.type}`) }}</span>
        </label>
      </div>
      <div class="space-y-2">
        <div
          v-for="(row, i) in simplexRows"
          :key="i"
          :ref="(el) => setSimplexRowRef(i, el)"
          class="-mx-2 -my-1 flex items-center gap-2 rounded-md px-2 py-1 hover:bg-muted/50"
        >
          <Checkbox
            :model-value="row.checked"
            @update:model-value="setSimplexRowChecked(i, $event === true)"
          />
          <div class="relative z-[1] min-w-[6rem] flex-1 cursor-text">
            <!-- Raw input: a compact field whose value, focus and blur drive the row list. -->
            <input
              type="text"
              :value="row.value"
              class="h-8 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-1 pr-8 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
              :class="{ 'border-destructive': row.checked && !row.value.trim() }"
              @input="(e: Event) => setSimplexRowValue(i, (e.target as HTMLInputElement).value)"
              @focus="setSimplexRowChecked(i, true)"
              @blur="handleSimplexBlur(i)"
            />
            <IconButton
              v-if="row.value"
              :label="t('common.clear')"
              size="icon-xs"
              class="absolute right-1.5 top-1/2 -translate-y-1/2"
              @click.stop="clearSimplexRow(i)"
            >
              <X class="size-3.5" />
            </IconButton>
          </div>
          <span class="ml-auto shrink-0 text-xs text-muted-foreground">{{ t('nets.simplexLabel') }}</span>
        </div>
      </div>
    </template>
  </FormField>
  </div>
</template>
