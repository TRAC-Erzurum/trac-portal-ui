import { computed, ref, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAsyncStaleGuard } from '@/composables'
import { api } from '@/lib/api'
import { isValidCallSignFormat } from '@/lib/callsign'
import { debounce } from '@/lib/utils'
import type { Branch } from '@/stores/branch'
import type { CertificateTemplate } from '@/types/certificate'
import type { CommunicationChannel } from '@/types/communication-channel'

export interface NetFormOperator {
  id: string
  callSign: string
  fullName?: string
  matchedFormerCallSign?: string
  user?: {
    fullName?: string
    role?: string
  }
}

export interface NetFormCallSign {
  id: string
  callSign: string
  isDefault: boolean
}

export type NetFormCertificateTemplate = CertificateTemplate

export interface SimplexRow {
  checked: boolean
  value: string
}

export interface NetChannelPayload {
  communicationChannelId?: string
  isSimplexAdHoc?: boolean
  simplexFrequency?: string
}

/** Call sign select option for typing a call sign by hand. */
export const CALL_SIGN_MANUAL = '__manual__'
/** Sentinel for "no template"; SelectItem cannot use value="" */
export const NO_TEMPLATE_VALUE = '__none__'

export const emptySimplexRow = (): SimplexRow => ({ checked: false, value: '' })

export const getOperatorLabel = (op: NetFormOperator) => {
  const displayName = op.user?.fullName || op.fullName
  return displayName ? `${op.callSign} - ${displayName}` : op.callSign
}

interface UseNetFormOptions {
  /** Branch whose operators are listed first in the search. */
  branchId: () => string | undefined
  /** Day (YYYY-MM-DD, Europe/Istanbul) used to resolve former call signs. */
  searchDate: () => string
  /** Search again when the text is the label of the operator that is already selected. */
  searchSelectedLabel: boolean
}

/**
 * State, validation and payload parts shared by `CreateNetSheet` and `EditNetSheet`.
 * What differs (defaults, reset on open, names, dates, the request) stays in the sheets.
 */
export function useNetForm(options: UseNetFormOptions) {
  const { t } = useI18n()

  const scheduledTime = ref('20:00')
  const estimatedDurationMinutes = ref(30)

  // --- Operator ---
  const selectedOperator = ref<NetFormOperator | null>(null)
  const operatorSearch = ref('')
  const operatorSuggestions = ref<NetFormOperator[]>([])
  const isSearchingOperators = ref(false)
  const showOperatorDropdown = ref(false)
  const operatorSearchGuard = useAsyncStaleGuard()

  const searchOperators = debounce(async (query: string) => {
    const branchId = options.branchId()
    if (!query || query.length < 2 || !branchId) {
      operatorSuggestions.value = []
      return
    }
    const token = operatorSearchGuard.beginReplace()
    isSearchingOperators.value = true
    try {
      const response = await api.get<NetFormOperator[]>(`/operator/search?q=${encodeURIComponent(query)}&sort=managed&branchId=${branchId}&date=${options.searchDate()}`)
      if (!operatorSearchGuard.isCurrent(token)) return
      // "Did you mean" items first.
      operatorSuggestions.value = [...(response || [])].sort(
        (a, b) => Number(!!b.matchedFormerCallSign) - Number(!!a.matchedFormerCallSign)
      )
    } catch {
      if (!operatorSearchGuard.isCurrent(token)) return
      operatorSuggestions.value = []
    } finally {
      if (operatorSearchGuard.isCurrent(token)) {
        isSearchingOperators.value = false
      }
    }
  }, 300)

  const isSelectedLabel = (text: string) =>
    !!selectedOperator.value && text === getOperatorLabel(selectedOperator.value)

  watch(operatorSearch, (val) => {
    if (val && (options.searchSelectedLabel || !isSelectedLabel(val))) {
      showOperatorDropdown.value = true
      searchOperators(val)
    } else {
      operatorSuggestions.value = []
    }
  })

  const selectOperator = (op: NetFormOperator) => {
    selectedOperator.value = op
    operatorSearch.value = getOperatorLabel(op)
    showOperatorDropdown.value = false
    operatorSuggestions.value = []
  }

  const clearOperator = () => {
    selectedOperator.value = null
    operatorSearch.value = ''
    operatorSuggestions.value = []
  }

  // --- Call sign ---
  const branchCallSigns = ref<NetFormCallSign[]>([])
  const selectedCallSignId = ref('')
  const manualCallSign = ref('')
  const isLoadingCallSigns = ref(false)
  const isManualCallSign = computed(() => selectedCallSignId.value === CALL_SIGN_MANUAL)
  const callSignField = computed(() =>
    isManualCallSign.value ? manualCallSign.value : selectedCallSignId.value
  )

  /** Loads the options only; the sheets decide what to select. The list is empty on failure. */
  const loadBranchCallSigns = async (branchId: string) => {
    isLoadingCallSigns.value = true
    try {
      const branch = await api.get<Branch>(`/branches/${branchId}`)
      branchCallSigns.value = branch.callSigns || []
    } catch (error) {
      console.error('Failed to load call signs:', error)
      branchCallSigns.value = []
    } finally {
      isLoadingCallSigns.value = false
    }
  }

  const callSignPayload = () => ({
    branchCallSignId: isManualCallSign.value ? null : selectedCallSignId.value || null,
    callSign: isManualCallSign.value ? manualCallSign.value.trim().toUpperCase() : null,
  })

  // --- Certificate template ---
  const certificateTemplates = ref<NetFormCertificateTemplate[]>([])
  const selectedCertificateTemplateId = ref<string>(NO_TEMPLATE_VALUE)
  const isLoadingCertificateTemplates = ref(false)

  const loadCertificateTemplates = async (branchId: string) => {
    isLoadingCertificateTemplates.value = true
    try {
      certificateTemplates.value = await api.get<NetFormCertificateTemplate[]>(`/branches/${branchId}/certificate-templates`)
    } catch (error) {
      console.error('Failed to load certificate templates:', error)
      certificateTemplates.value = []
    } finally {
      isLoadingCertificateTemplates.value = false
    }
  }

  const certificateTemplatePayload = () =>
    selectedCertificateTemplateId.value === NO_TEMPLATE_VALUE
      ? null
      : selectedCertificateTemplateId.value

  // --- Communication channels ---
  const channels = ref<CommunicationChannel[]>([])
  const selectedChannelIds = ref<string[]>([])
  const isLoadingChannels = ref(false)
  const simplexRows = ref<SimplexRow[]>([emptySimplexRow()])

  const loadChannels = async (branchId: string) => {
    isLoadingChannels.value = true
    try {
      const response = await api.get<{ data: CommunicationChannel[]; total: number }>(`/branches/${branchId}/communication-channel?pageSize=100`)
      channels.value = response.data.filter(ch => ch.isActive)
    } catch (error) {
      console.error('Failed to load communication channels:', error)
      channels.value = []
    } finally {
      isLoadingChannels.value = false
    }
  }

  /** Selected channels for the request; the `channels` validator checks them first. */
  const buildChannelsPayload = (): NetChannelPayload[] => {
    const simplexFreqs = simplexRows.value
      .filter(row => row.checked && row.value.trim())
      .map(row => row.value.trim())
    return [
      ...selectedChannelIds.value.map(communicationChannelId => ({ communicationChannelId })),
      ...simplexFreqs.map(simplexFrequency => ({ isSimplexAdHoc: true, simplexFrequency })),
    ]
  }

  // --- Validation, to be spread into the sheet's `useFormValidation` call ---
  const validators = {
    operator: [
      () => selectedOperator.value ? true as const : t('form.validation.required')
    ],
    callSign: [
      () => {
        if (isManualCallSign.value) {
          const manual = manualCallSign.value.trim()
          if (!manual) return t('form.validation.required')
          return isValidCallSignFormat(manual, { allowSlashes: true })
            ? true as const
            : t('error.callSignInvalid')
        }
        return selectedCallSignId.value ? true as const : t('form.validation.required')
      }
    ],
    channels: [
      () => {
        const checkedRows = simplexRows.value.filter(row => row.checked)
        const hasChannels = selectedChannelIds.value.length > 0 ||
          checkedRows.some(row => row.value.trim())
        if (!hasChannels || !checkedRows.every(row => row.value.trim())) {
          return t('nets.atLeastOneInfrastructureOrSimplexRequired')
        }
        const freqs = checkedRows.map(row => row.value.trim())
        return freqs.length === new Set(freqs).size ? true as const : t('nets.duplicateFrequency')
      }
    ],
  }
  const validatedFields: Record<string, Ref<unknown>> = {
    operator: selectedOperator,
    callSign: callSignField,
    channels: selectedChannelIds,
  }

  return {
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
    loadBranchCallSigns,
    callSignPayload,
    certificateTemplates,
    selectedCertificateTemplateId,
    isLoadingCertificateTemplates,
    loadCertificateTemplates,
    certificateTemplatePayload,
    channels,
    selectedChannelIds,
    isLoadingChannels,
    simplexRows,
    loadChannels,
    buildChannelsPayload,
    validators,
    validatedFields,
  }
}

export type NetForm = ReturnType<typeof useNetForm>
