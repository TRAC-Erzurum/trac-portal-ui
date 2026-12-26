<script setup lang="ts">
import { ref, shallowRef, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Award, CalendarClock, Check, FileText, Target } from 'lucide-vue-next'
import { RadioGroupIndicator, RadioGroupItem, RadioGroupRoot } from 'reka-ui'
import { Checkbox } from '@/components/ui/checkbox'
import { DateTimePicker } from '@/components/ui/date-time-picker'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import CertificateTemplatePicker from '@/components/certificates/CertificateTemplatePicker.vue'
import type { CertificateValues } from '@/components/certificates/certificate-fields'
import { AlertBanner, FormField, FormSheet, SectionHeader } from '@/components/shared'
import SegmentedControl from '@/components/shared/SegmentedControl.vue'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { useFormat, useFormValidation } from '@/composables'
import { parseUtcInput, toUtcDateTimeInput, utcInputToIso } from '@/lib/local-date-time'
import {
  firstUpcomingPeriodStart,
  nextPeriodStart,
  periodStartContaining,
  periodStartToValue,
  periodValueToStart,
} from '@/lib/contest-period'
import {
  CONTEST_DEFAULT_GRACE_HOURS,
  CONTEST_GRACE_PRESETS,
  CONTEST_RECURRENCES,
  CONTEST_SCORING_OPTIONS,
  contestGraceLabel,
  contestRecurrenceLabel,
} from '@/constants/contest'
import { useAuthStore } from '@/stores/auth'
import { useBranchStore, type Branch, type UserBranchMembership } from '@/stores/branch'
import type { CertificateTemplate } from '@/types/certificate'
import type { ContestDetail, ContestMetric, ContestRecurrence } from '@/types/contest'

type RecurringRecurrence = Exclude<ContestRecurrence, 'ONE_TIME'>

const props = defineProps<{
  open: boolean
  contest?: ContestDetail | null
  /** Organizer branch to preselect (e.g. the list filter), if the user may organize for it. */
  defaultBranchId?: string
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'saved': []
}>()

const { t } = useI18n()
const { dateTime, monthYear } = useFormat()
const authStore = useAuthStore()
const branchStore = useBranchStore()

const isEdit = computed(() => !!props.contest)
/** After the start the API keeps scoring, recurrence, start and certificate conditions fixed. */
const locked = computed(() => !!props.contest && new Date(props.contest.startsAt).getTime() <= Date.now())

const organizerId = ref('')
const name = ref('')
const description = ref('')
const metric = ref<ContestMetric>('CONFIRMED_QSO')
const recurrence = ref<ContestRecurrence>('ONE_TIME')
/** One-time contest: UTC "YYYY-MM-DDTHH:mm". */
const oneTimeStart = ref('')
const oneTimeEnd = ref('')
/** Recurring contest: period values (see `@/lib/contest-period`). */
const firstPeriod = ref('')
const lastPeriod = ref('')
const openEnded = ref(true)
const graceHours = ref(CONTEST_DEFAULT_GRACE_HOURS)
const rankEnabled = ref(false)
const rankCount = ref(3)
const rankTemplateId = ref('')
const thresholdEnabled = ref(false)
const thresholdValue = ref(20)
const thresholdTemplateId = ref('')

const organizers = ref<Branch[]>([])
const isLoadingOrganizers = ref(false)
const templates = ref<CertificateTemplate[]>([])
const isLoadingTemplates = ref(false)
const isLoading = ref(false)
const formBodyRef = shallowRef<HTMLElement | null>(null)

const isRecurring = computed(() => recurrence.value !== 'ONE_TIME')
const recurringKind = computed(() => recurrence.value as RecurringRecurrence)

const organizerLabel = (b: { name: string; isHeadquarters?: boolean }) =>
  b.isHeadquarters ? t('contests.headquarters') : b.name

/** Organizer shown as text: always in edit mode, and when the user can organize for one branch only. */
const fixedOrganizerName = computed(() => {
  if (props.contest) return organizerLabel(props.contest.organizer)
  if (organizers.value.length === 1) return organizerLabel(organizers.value[0])
  return ''
})

/** The organizer is a select only when there is more than one branch to choose from. */
const canPickOrganizer = computed(() =>
  !isLoadingOrganizers.value && !fixedOrganizerName.value && organizers.value.length > 0,
)

// --- Options ---------------------------------------------------------------

const recurrenceOptions = computed(() =>
  CONTEST_RECURRENCES.map((value) => ({ value, label: contestRecurrenceLabel(value, t) })),
)

const graceOptions = computed(() => {
  const values = [...CONTEST_GRACE_PRESETS]
  // Keep a value set before these presets existed visible and selectable.
  if (!values.includes(graceHours.value)) values.push(graceHours.value)
  return values.map((value) => ({ value, label: contestGraceLabel(value, t) }))
})

function periodOptionLabel(start: Date): string {
  if (recurrence.value === 'MONTHLY') {
    return monthYear(start, { utc: true })
  }
  return String(start.getUTCFullYear())
}

/** Month or year choices from `from`, plus `keep` when it falls outside the list. */
function periodOptions(from: Date, count: number, keep: string) {
  const kind = recurringKind.value
  const options: { value: string; label: string }[] = []
  let start = from
  for (let i = 0; i < count; i++) {
    options.push({ value: periodStartToValue(kind, start), label: periodOptionLabel(start) })
    start = nextPeriodStart(kind, start)
  }
  const kept = keep ? periodValueToStart(kind, keep) : null
  if (kept && !options.some((o) => o.value === keep)) {
    options.unshift({ value: keep, label: periodOptionLabel(kept) })
  }
  return options
}

const firstPeriodOptions = computed(() => {
  if (!isRecurring.value) return []
  const count = recurrence.value === 'MONTHLY' ? 24 : 10
  return periodOptions(firstUpcomingPeriodStart(recurringKind.value), count, firstPeriod.value)
})

const lastPeriodOptions = computed(() => {
  if (!isRecurring.value) return []
  const first = periodValueToStart(recurringKind.value, firstPeriod.value) ?? firstUpcomingPeriodStart(recurringKind.value)
  // Once running, the last period can be any period from the current one on.
  const from = locked.value ? periodStartContaining(recurringKind.value, new Date()) : first
  const count = recurrence.value === 'MONTHLY' ? 60 : 20
  return periodOptions(from, count, lastPeriod.value)
})

/** Earliest day the weekly pickers offer. */
const weeklyFirstMinDate = computed(() => periodStartToValue('WEEKLY', firstUpcomingPeriodStart('WEEKLY')))
const weeklyLastMinDate = computed(() =>
  locked.value ? periodStartToValue('WEEKLY', periodStartContaining('WEEKLY', new Date())) : firstPeriod.value || weeklyFirstMinDate.value,
)

function periodBounds(value: string): string {
  if (!isRecurring.value || !value) return ''
  const start = periodValueToStart(recurringKind.value, value)
  if (!start) return ''
  const end = nextPeriodStart(recurringKind.value, start)
  return `${dateTime(start, { utc: true })} – ${dateTime(end, { utc: true })}`
}

const todayUtc = computed(() => toUtcDateTimeInput(new Date()).slice(0, 10))

// --- Loading -------------------------------------------------------------------

/** Branches the user may organize for: approved admin/president memberships, plus headquarters for super admins. */
const loadOrganizers = async () => {
  isLoadingOrganizers.value = true
  try {
    const memberships = await api.get<UserBranchMembership[]>('/users/me/branches')
    const options = memberships
      .filter((m) => m.status === 'approved' && (m.role === 'admin' || m.role === 'president'))
      .map((m) => m.branch)
      .filter(Boolean)
    if (authStore.isSuperAdmin && !options.some((b) => b.isHeadquarters)) {
      const res = await api.get<{ data: Branch[] }>('/branches?pageNumber=1&pageSize=100')
      const headquarters = res.data.find((b) => b.isHeadquarters)
      if (headquarters) options.unshift(headquarters)
    }
    organizers.value = options
  } catch {
    organizers.value = []
  } finally {
    isLoadingOrganizers.value = false
  }
}

const pickDefaultOrganizer = (): string => {
  const ids = organizers.value.map((b) => b.id)
  if (props.defaultBranchId && ids.includes(props.defaultBranchId)) return props.defaultBranchId
  const current = branchStore.currentBranch?.id
  if (current && ids.includes(current)) return current
  return ids[0] ?? ''
}

let templateRequest = 0
const loadTemplates = async (branchId: string) => {
  const request = ++templateRequest
  if (!branchId) return
  isLoadingTemplates.value = true
  try {
    const list = await api.get<CertificateTemplate[]>(`/branches/${branchId}/certificate-templates`)
    if (request !== templateRequest) return
    templates.value = list
  } catch {
    if (request === templateRequest) templates.value = []
  } finally {
    if (request === templateRequest) isLoadingTemplates.value = false
  }
  const ids = templates.value.map((tp) => tp.id)
  if (!ids.includes(rankTemplateId.value)) rankTemplateId.value = ''
  if (!ids.includes(thresholdTemplateId.value)) thresholdTemplateId.value = ''
  // With a single template there is nothing to choose.
  if (ids.length === 1) {
    if (!rankTemplateId.value) rankTemplateId.value = ids[0]
    if (!thresholdTemplateId.value) thresholdTemplateId.value = ids[0]
  }
}

watch(organizerId, (id, previous) => {
  if (id === previous) return
  // The other branch's templates must not stay on screen while loading.
  templates.value = []
  loadTemplates(id)
})

const organizerBranch = computed(() => organizers.value.find((b) => b.id === organizerId.value))
const organizerBranchName = computed(() => organizerBranch.value?.name)
const organizerCallSign = computed(() => {
  const callSigns = organizerBranch.value?.callSigns ?? []
  return (callSigns.find((c) => c.isDefault) ?? callSigns[0])?.callSign
})

/** The period label is formatted by the server, so it keeps its field label. */
const certificateValues = computed<CertificateValues>(() =>
  Object.fromEntries(
    Object.entries({
      event_name: name.value.trim(),
      contest_name: name.value.trim(),
      branch_name: organizerBranchName.value ?? '',
      branch_callsign: organizerCallSign.value ?? '',
    }).filter(([, value]) => value),
  ),
)

const reloadTemplates = () => loadTemplates(organizerId.value)

// --- Time ------------------------------------------------------------------

function nextFullHour(): string {
  const d = new Date()
  d.setUTCHours(d.getUTCHours() + 1, 0, 0, 0)
  return toUtcDateTimeInput(d)
}

function setRecurrence(value: ContestRecurrence) {
  if (value === recurrence.value) return
  recurrence.value = value
  oneTimeStart.value = value === 'ONE_TIME' ? nextFullHour() : ''
  oneTimeEnd.value = ''
  firstPeriod.value = value === 'ONE_TIME' ? '' : periodStartToValue(value, firstUpcomingPeriodStart(value))
  lastPeriod.value = ''
  openEnded.value = true
}

function onFirstPeriodChange(value: string) {
  firstPeriod.value = value
  const first = periodValueToStart(recurringKind.value, value)
  const last = periodValueToStart(recurringKind.value, lastPeriod.value)
  if (first && last && last.getTime() < first.getTime()) lastPeriod.value = ''
}

const startIso = computed<string | null>(() => {
  if (!isRecurring.value) return oneTimeStart.value ? utcInputToIso(oneTimeStart.value) : null
  return periodValueToStart(recurringKind.value, firstPeriod.value)?.toISOString() ?? null
})

const endIso = computed<string | null>(() => {
  if (!isRecurring.value) return oneTimeEnd.value ? utcInputToIso(oneTimeEnd.value) : null
  if (openEnded.value) return null
  const last = periodValueToStart(recurringKind.value, lastPeriod.value)
  // The contest ends when its last period ends.
  return last ? nextPeriodStart(recurringKind.value, last).toISOString() : null
})

// --- Reset -----------------------------------------------------------------

const reset = () => {
  const c = props.contest
  organizerId.value = c?.branchId ?? c?.organizer.id ?? ''
  name.value = c?.name ?? ''
  description.value = c?.description ?? ''
  metric.value = c?.metric ?? 'CONFIRMED_QSO'
  recurrence.value = c?.recurrence ?? 'ONE_TIME'
  graceHours.value = c?.graceHours ?? CONTEST_DEFAULT_GRACE_HOURS
  rankEnabled.value = (c?.rankCount ?? 0) > 0
  rankCount.value = c?.rankCount ?? 3
  rankTemplateId.value = c?.rankCertificateTemplateId ?? ''
  thresholdEnabled.value = (c?.thresholdValue ?? 0) > 0
  thresholdValue.value = c?.thresholdValue ?? 20
  thresholdTemplateId.value = c?.thresholdCertificateTemplateId ?? ''
  oneTimeStart.value = ''
  oneTimeEnd.value = ''
  firstPeriod.value = ''
  lastPeriod.value = ''
  openEnded.value = true
  if (!c) {
    rankEnabled.value = true
    oneTimeStart.value = nextFullHour()
  } else if (c.recurrence === 'ONE_TIME') {
    oneTimeStart.value = toUtcDateTimeInput(new Date(c.startsAt))
    oneTimeEnd.value = c.endsAt ? toUtcDateTimeInput(new Date(c.endsAt)) : ''
  } else {
    const kind = c.recurrence
    firstPeriod.value = periodStartToValue(kind, new Date(c.startsAt))
    if (c.endsAt) {
      openEnded.value = false
      // The last period is the one running just before the end.
      lastPeriod.value = periodStartToValue(kind, periodStartContaining(kind, new Date(new Date(c.endsAt).getTime() - 1)))
    }
  }
  resetValidation()
}

watch(() => props.open, async (open) => {
  if (!open) return
  const previousOrganizer = organizerId.value
  reset()
  if (isEdit.value) {
    // A changed organizer loads its templates through the watcher above; reload an unchanged one here.
    if (organizerId.value === previousOrganizer) loadTemplates(organizerId.value)
    return
  }
  // reset() cleared the organizer, so setting it here always reaches the watcher.
  await loadOrganizers()
  organizerId.value = pickDefaultOrganizer()
})

// --- Validation -----------------------------------------------------------------


const { errorOf, touchField, submitForm, resetValidation } = useFormValidation(
  {
    organizer: [() => (organizerId.value ? true : t('contests.selectOrganizer'))],
    name: [() => (name.value.trim() ? true : t('form.validation.required'))],
    start: [
      () => {
        const value = isRecurring.value ? firstPeriod.value : oneTimeStart.value
        if (!value) return t('form.validation.required')
        if (!startIso.value || (!isRecurring.value && !parseUtcInput(value))) return t('form.validation.invalid')
        if (!locked.value && new Date(startIso.value).getTime() < Date.now()) return t('error.contestStartInPast')
        return true
      },
    ],
    end: [
      () => {
        if (isRecurring.value && openEnded.value) return true
        const value = isRecurring.value ? lastPeriod.value : oneTimeEnd.value
        if (!value) return t('form.validation.required')
        if (!endIso.value) return t('form.validation.invalid')
        if (startIso.value && new Date(endIso.value).getTime() <= new Date(startIso.value).getTime()) {
          return t('contests.endBeforeStart')
        }
        return true
      },
    ],
    certificate: [() => (rankEnabled.value || thresholdEnabled.value ? true : t('contests.certificateRequired'))],
    rankCount: [
      () => (!rankEnabled.value || (Number.isInteger(rankCount.value) && rankCount.value >= 1 && rankCount.value <= 10)
        ? true
        : t('contests.rankCountRange')),
    ],
    rankTemplate: [() => (!rankEnabled.value || rankTemplateId.value ? true : t('contests.selectTemplate'))],
    thresholdValue: [
      () => (!thresholdEnabled.value || (Number.isInteger(thresholdValue.value) && thresholdValue.value >= 1)
        ? true
        : t('contests.thresholdMin')),
    ],
    thresholdTemplate: [() => (!thresholdEnabled.value || thresholdTemplateId.value ? true : t('contests.selectTemplate'))],
  },
  {
    organizer: organizerId,
    name,
    start: computed(() => `${oneTimeStart.value}|${firstPeriod.value}|${recurrence.value}`),
    end: computed(() => `${oneTimeEnd.value}|${lastPeriod.value}|${openEnded.value}|${oneTimeStart.value}|${firstPeriod.value}`),
    certificate: computed(() => `${rankEnabled.value}|${thresholdEnabled.value}`),
    rankCount,
    rankTemplate: rankTemplateId,
    thresholdValue,
    thresholdTemplate: thresholdTemplateId,
  },
)

const showError = (field: string) => !!errorOf(field)
const fieldError = errorOf
/** Exact start and end of the chosen period; the error message takes its place. */
const periodHint = (field: string, value: string) => (showError(field) ? undefined : periodBounds(value))

// --- Submit ----------------------------------------------------------------------

const submit = async () => {
  if (!submitForm(formBodyRef.value)) return
  isLoading.value = true
  const editable = {
    name: name.value.trim(),
    description: description.value.trim() || null,
    graceHours: graceHours.value,
    rankCertificateTemplateId: rankEnabled.value ? rankTemplateId.value : null,
    thresholdCertificateTemplateId: thresholdEnabled.value ? thresholdTemplateId.value : null,
  }
  // After the start the API refuses changes to scoring, recurrence, start and certificate conditions.
  const payload = locked.value
    ? { ...editable, ...(isRecurring.value ? { endsAt: endIso.value } : {}) }
    : {
        ...editable,
        metric: metric.value,
        recurrence: recurrence.value,
        startsAt: startIso.value,
        endsAt: endIso.value,
        rankCount: rankEnabled.value ? rankCount.value : null,
        thresholdValue: thresholdEnabled.value ? thresholdValue.value : null,
      }
  try {
    if (isEdit.value && props.contest) {
      await api.patch(`/branches/${organizerId.value}/contests/${props.contest.id}`, payload)
      toast.success(t('contests.updated'))
    } else {
      await api.post(`/branches/${organizerId.value}/contests`, payload)
      toast.success(t('contests.createSuccess'))
    }
    emit('saved')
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
    :title="isEdit ? t('contests.editTitle') : t('contests.createTitle')"
    :description="t('contests.formDescription')"
    novalidate
    :submitting="isLoading"
    @update:open="emit('update:open', $event)"
    @submit="submit"
  >
    <div ref="formBodyRef" class="space-y-6">
      <AlertBanner v-if="locked" tone="warning" size="sm" role="note" :message="t('contests.lockedHint')" />

      <section class="space-y-4">
      <SectionHeader size="sm" as="h3" :icon="FileText" :title="t('contests.sectionGeneral')" />

      <FormField
        id="contest-name"
        v-slot="{ field }"
        :label="t('contests.name')"
        required
        :error="fieldError('name')"
        @blur="touchField('name')"
      >
        <Input
          v-bind="field"
          v-model="name"
          maxlength="150"
        />
      </FormField>

      <FormField
        id="contest-organizer"
        v-slot="{ field }"
        :label="t('contests.organizer')"
        :group="!canPickOrganizer"
        required
        :error="fieldError('organizer')"
        @blur="touchField('organizer')"
      >
        <Skeleton v-if="isLoadingOrganizers" class="h-9 w-full" />
        <p v-else-if="fixedOrganizerName" class="flex h-9 items-center text-sm font-medium">{{ fixedOrganizerName }}</p>
        <p v-else-if="organizers.length === 0" class="text-sm text-muted-foreground">{{ t('contests.noOrganizer') }}</p>
        <Select v-else v-model="organizerId" :disabled="isLoading">
          <SelectTrigger v-bind="field" class="w-full">
            <SelectValue :placeholder="t('contests.selectOrganizer')" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="b in organizers" :key="b.id" :value="b.id">{{ organizerLabel(b) }}</SelectItem>
          </SelectContent>
        </Select>
      </FormField>

      <FormField id="contest-desc" v-slot="{ field }" :label="t('contests.description')">
        <Textarea v-bind="field" v-model="description" rows="2" class="min-h-16" />
      </FormField>
      </section>

      <section class="space-y-4">
      <SectionHeader size="sm" as="h3" heading-id="contest-scoring-heading" :icon="Target" :title="t('contests.sectionScoring')" />
      <RadioGroupRoot
        v-model="metric"
        :disabled="locked"
        aria-labelledby="contest-scoring-heading"
        class="grid grid-cols-2 gap-2"
      >
        <RadioGroupItem
          v-for="option in CONTEST_SCORING_OPTIONS"
          :key="option.value"
          :value="option.value"
          class="group relative flex flex-col items-start gap-1 rounded-lg border border-input p-3 text-left outline-none transition-colors hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent data-[state=checked]:border-primary data-[state=checked]:bg-primary/5 dark:data-[state=checked]:bg-primary/15"
        >
          <span class="flex w-full items-center gap-2 pr-5">
            <component :is="option.icon" class="size-4 shrink-0 text-muted-foreground group-data-[state=checked]:text-primary dark:group-data-[state=checked]:text-foreground" aria-hidden="true" />
            <span class="text-sm font-medium leading-tight">{{ t(`contests.scoring.${option.value}.title`) }}</span>
          </span>
          <span class="text-xs leading-snug text-muted-foreground">{{ t(`contests.scoring.${option.value}.rule`) }}</span>
          <RadioGroupIndicator class="absolute right-2.5 top-3 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Check class="size-3.5" aria-hidden="true" />
          </RadioGroupIndicator>
        </RadioGroupItem>
      </RadioGroupRoot>
      </section>

      <section class="space-y-4">
      <SectionHeader size="sm" as="h3" :icon="CalendarClock" :title="t('contests.sectionTime')" />

      <FormField id="contest-recurrence" v-slot="{ labelId }" :label="t('contests.recurrence')" group required>
        <SegmentedControl
          :model-value="recurrence"
          :options="recurrenceOptions"
          :disabled="locked"
          :aria-labelledby="labelId"
          @update:model-value="setRecurrence"
        />
      </FormField>

      <template v-if="!isRecurring">
        <FormField
          id="contest-start"
          v-slot="{ id, invalid }"
          :label="t('contests.start')"
          required
          :error="fieldError('start')"
          hint="UTC"
          @blur="touchField('start')"
        >
          <DateTimePicker
            :id="id"
            v-model="oneTimeStart"
            with-time
            :min-date="locked ? undefined : todayUtc"
            :disabled="locked"
            :invalid="invalid"
          />
        </FormField>
        <FormField
          id="contest-end"
          v-slot="{ id, invalid }"
          :label="t('contests.end')"
          required
          :error="fieldError('end')"
          hint="UTC"
          @blur="touchField('end')"
        >
          <DateTimePicker
            :id="id"
            v-model="oneTimeEnd"
            with-time
            :min-date="locked ? undefined : (oneTimeStart.slice(0, 10) || todayUtc)"
            :disabled="locked"
            :invalid="invalid"
          />
        </FormField>
      </template>

      <template v-else>
        <FormField
          id="contest-first-period"
          v-slot="{ field, id, invalid }"
          :label="t(`contests.firstPeriod.${recurrence}`)"
          required
          :error="fieldError('start')"
          :hint="periodHint('start', firstPeriod)"
          @blur="touchField('start')"
        >
          <DateTimePicker
            v-if="recurrence === 'WEEKLY'"
            :id="id"
            :model-value="firstPeriod"
            :min-date="locked ? undefined : weeklyFirstMinDate"
            :week-starts-on="1"
            :disabled="locked"
            :invalid="invalid"
            @update:model-value="onFirstPeriodChange"
          />
          <Select v-else :model-value="firstPeriod" :disabled="locked" @update:model-value="onFirstPeriodChange(String($event))">
            <SelectTrigger v-bind="field" class="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="o in firstPeriodOptions" :key="o.value" :value="o.value">{{ o.label }}</SelectItem>
            </SelectContent>
          </Select>
        </FormField>

        <div class="space-y-2">
          <FormField id="contest-open-ended" v-slot="{ field }" :label="t('contests.openEnded')" inline>
            <Checkbox v-bind="field" v-model="openEnded" />
          </FormField>
          <FormField
            v-if="!openEnded"
            id="contest-last-period"
            v-slot="{ field, id, invalid }"
            class="pt-1"
            :label="t(`contests.lastPeriod.${recurrence}`)"
            required
            :error="fieldError('end')"
            :hint="periodHint('end', lastPeriod)"
            @blur="touchField('end')"
          >
            <DateTimePicker
              v-if="recurrence === 'WEEKLY'"
              :id="id"
              v-model="lastPeriod"
              :min-date="weeklyLastMinDate"
              :week-starts-on="1"
              :invalid="invalid"
            />
            <Select v-else v-model="lastPeriod">
              <SelectTrigger v-bind="field" class="w-full">
                <SelectValue :placeholder="t('common.select')" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="o in lastPeriodOptions" :key="o.value" :value="o.value">{{ o.label }}</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
        </div>
      </template>

      <FormField id="contest-grace" v-slot="{ labelId }" :label="t('contests.grace')" :hint="t('contests.graceHelp')" group>
        <SegmentedControl v-model="graceHours" :options="graceOptions" :aria-labelledby="labelId" />
      </FormField>
      </section>

      <section class="space-y-4">
      <SectionHeader size="sm" as="h3" :icon="Award" :title="t('contests.sectionCertificate')" />

      <div class="space-y-2">
        <div class="flex flex-wrap items-center gap-2 text-sm">
          <Checkbox id="contest-rank" v-model="rankEnabled" :disabled="locked" :aria-label="t('contests.rankAria')" />
          <label for="contest-rank" class="cursor-pointer select-none">{{ t('contests.rankBefore') }}</label>
          <Input
            v-model.number="rankCount"
            type="number"
            inputmode="numeric"
            min="1"
            max="10"
            class="h-8 w-16 text-center"
            :aria-label="t('contests.rankCountAria')"
            :disabled="locked || !rankEnabled"
            :class="showError('rankCount') ? 'border-destructive' : ''"
          />
          <label for="contest-rank" class="cursor-pointer select-none">{{ t('contests.rankAfter') }}</label>
        </div>
        <p v-if="showError('rankCount')" class="text-xs text-destructive">{{ fieldError('rankCount') }}</p>
        <div v-if="rankEnabled" class="space-y-2 pl-6">
          <CertificateTemplatePicker
            :id="'contest-rank-template'"
            v-model="rankTemplateId"
            :templates="templates"
            :branch-id="organizerId"
            context="contest"
            :reload="reloadTemplates"
            :known-values="certificateValues"
            :branch-name="organizerBranchName"
            :branch-call-sign="organizerCallSign"
            :disabled="!organizerId"
            :loading="isLoadingTemplates"
            :invalid="showError('rankTemplate')"
            @blur="touchField('rankTemplate')"
          />
          <p v-if="showError('rankTemplate')" class="text-xs text-destructive">{{ fieldError('rankTemplate') }}</p>
          <p class="text-xs text-muted-foreground">{{ t('contests.tieNote') }}</p>
        </div>
      </div>

      <div class="space-y-2">
        <div class="flex flex-wrap items-center gap-2 text-sm">
          <Checkbox id="contest-threshold" v-model="thresholdEnabled" :disabled="locked" :aria-label="t('contests.thresholdAria')" />
          <Input
            v-model.number="thresholdValue"
            type="number"
            inputmode="numeric"
            min="1"
            class="h-8 w-20 text-center"
            :aria-label="t('contests.thresholdValueAria')"
            :disabled="locked || !thresholdEnabled"
            :class="showError('thresholdValue') ? 'border-destructive' : ''"
          />
          <label for="contest-threshold" class="cursor-pointer select-none">{{ t('contests.thresholdAfter') }}</label>
        </div>
        <p v-if="showError('thresholdValue')" class="text-xs text-destructive">{{ fieldError('thresholdValue') }}</p>
        <div v-if="thresholdEnabled" class="space-y-2 pl-6">
          <CertificateTemplatePicker
            :id="'contest-threshold-template'"
            v-model="thresholdTemplateId"
            :templates="templates"
            :branch-id="organizerId"
            context="contest-threshold"
            :reload="reloadTemplates"
            :known-values="certificateValues"
            :branch-name="organizerBranchName"
            :branch-call-sign="organizerCallSign"
            :disabled="!organizerId"
            :loading="isLoadingTemplates"
            :invalid="showError('thresholdTemplate')"
            @blur="touchField('thresholdTemplate')"
          />
          <p v-if="showError('thresholdTemplate')" class="text-xs text-destructive">{{ fieldError('thresholdTemplate') }}</p>
        </div>
      </div>

      <p v-if="showError('certificate')" class="text-xs text-destructive">{{ fieldError('certificate') }}</p>
      </section>
    </div>
  </FormSheet>
</template>
