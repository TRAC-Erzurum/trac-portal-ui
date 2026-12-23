<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormat } from '@/composables'
import { toast } from 'vue-sonner'
import ObservationPhotoInput from '@/components/disasters/ObservationPhotoInput.vue'
import SeverityRadioGroup from '@/components/disasters/SeverityRadioGroup.vue'
import { FormField, FormSheet } from '@/components/shared'
import { requiredRule, useFormValidation } from '@/composables'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { translateError } from '@/i18n'
import { getAllowedChildTypes } from '@/lib/observation-hierarchy'
import { getFollowUpRelation, isFollowUpType } from '@/lib/observation-lifecycle'
import { api, type ApiError } from '@/lib/api'
import type {
  Observation,
  ObservationResourceKind,
  ObservationSeverity,
  ObservationType,
} from '@/types/disaster'

const props = defineProps<{
  open: boolean
  disasterId: string
  parentObservation: Observation | null
  /** Children of the parent root: candidates for the record a follow-up acts on. */
  children?: Observation[]
  initialType?: ObservationType
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  created: []
}>()

const { t } = useI18n()
const { time } = useFormat()

const RESOURCE_KINDS: ObservationResourceKind[] = [
  'WATER',
  'FOOD',
  'SHELTER',
  'MEDICAL_SUPPLIES',
  'ENERGY',
  'PERSONNEL',
  'OTHER',
]

const type = ref<ObservationType | ''>('')
const severity = ref<ObservationSeverity | 'NONE'>('NONE')
const description = ref('')
const eventTime = ref('')
const photoFiles = ref<File[]>([])
const targetId = ref('')
const resourceKind = ref<ObservationResourceKind | ''>('')
const isLoading = ref(false)

const allowedTypes = computed(() => {
  if (!props.parentObservation) return []
  return getAllowedChildTypes(props.parentObservation.type)
})

// A follow-up that does not act on the root itself must name the specific record it acts on.
// When the root is a valid target, the API links it and nothing is sent.
const requiresTarget = computed(() => {
  const parent = props.parentObservation
  const selected = type.value
  if (!parent || !selected) return false
  return isFollowUpType(selected) && getFollowUpRelation(selected, parent.type) === null
})

const targetOptions = computed<Observation[]>(() => {
  const selected = type.value
  if (!requiresTarget.value || !selected) return []
  return (props.children ?? [])
    .filter((child) => getFollowUpRelation(selected, child.type) !== null)
    .sort((a, b) => new Date(a.eventTime).getTime() - new Date(b.eventTime).getTime())
})

const noTargetAvailable = computed(() => requiresTarget.value && targetOptions.value.length === 0)

const showResourceKind = computed(() => type.value === 'RESOURCE_NEED')

const required = () => requiredRule(t('form.validation.required'))

const { errorOf, touchField, submitForm, resetValidation } = useFormValidation(
  {
    type: [(value) => required()(value)],
    targetId: [
      (value) => {
        if (!requiresTarget.value) return true
        if (noTargetAvailable.value) return t('disaster.followTargetNone')
        return required()(value)
      },
    ],
    resourceKind: [(value) => (showResourceKind.value ? required()(value) : true)],
  },
  { type, targetId, resourceKind },
)

function defaultTargetId(): string {
  return targetOptions.value.length === 1 ? (targetOptions.value[0]?.id ?? '') : ''
}

function targetOptionLabel(option: Observation): string {
  const parts = [
    t(`disaster.observationType.${option.type}`),
    time(option.eventTime),
  ]
  if (option.resourceKind) parts.push(t(`disaster.resourceKind.${option.resourceKind}`))
  return parts.join(' · ')
}

function toLocalDatetimeValue(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const showTypeSelect = computed(
  () => !props.initialType,
)

watch(() => props.open, (isOpen) => {
  if (isOpen) {
    const preset =
      props.initialType && allowedTypes.value.includes(props.initialType)
        ? props.initialType
        : allowedTypes.value[0] ?? ''
    type.value = preset
    severity.value = 'NONE'
    description.value = ''
    eventTime.value = toLocalDatetimeValue()
    photoFiles.value = []
    resourceKind.value = ''
    targetId.value = defaultTargetId()
    resetValidation()
  }
})

// Keeps the chosen target when it is still valid; otherwise falls back to the default (single option or none).
watch(targetOptions, (options) => {
  if (!options.some((option) => option.id === targetId.value)) {
    targetId.value = defaultTargetId()
  }
})

async function handleSubmit() {
  if (!submitForm() || !props.parentObservation || !type.value) return

  isLoading.value = true
  try {
    const created = await api.post<Observation>(
      `/disaster/${props.disasterId}/observations`,
      {
        parentObservationId: props.parentObservation.id,
        type: type.value,
        followsObservationId: requiresTarget.value ? targetId.value : undefined,
        resourceKind: showResourceKind.value ? resourceKind.value || undefined : undefined,
        severity: severity.value === 'NONE' ? undefined : severity.value,
        description: description.value.trim() || undefined,
        eventTime: eventTime.value ? new Date(eventTime.value).toISOString() : undefined,
      },
    )
    if (photoFiles.value.length > 0) {
      const formData = new FormData()
      for (const file of photoFiles.value) {
        formData.append('photos', file)
      }
      await api.post(`/observation/${created.id}/photos`, formData)
    }
    toast.success(t('disaster.addInformationSuccess'))
    emit('created')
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
    :title="t('disaster.addInformation')"
    :description="t('disaster.addInformationDescription')"
    :submitting="isLoading"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <FormField
      v-if="showTypeSelect"
      id="add-info-type"
      v-slot="{ field }"
      :label="t('disaster.typeLabel')"
      required
      :error="errorOf('type')"
      @blur="touchField('type')"
    >
      <Select v-model="type">
        <SelectTrigger v-bind="field" class="w-full">
          <SelectValue :placeholder="t('disaster.selectType')" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem v-for="opt in allowedTypes" :key="opt" :value="opt">
            {{ t(`disaster.observationType.${opt}`) }}
          </SelectItem>
        </SelectContent>
      </Select>
    </FormField>

    <FormField
      v-if="requiresTarget"
      id="add-info-target"
      v-slot="{ field }"
      :label="t('disaster.followTarget')"
      required
      :hint="noTargetAvailable ? t('disaster.followTargetNone') : undefined"
      :error="errorOf('targetId')"
      @blur="touchField('targetId')"
    >
      <Select v-model="targetId" :disabled="noTargetAvailable">
        <SelectTrigger v-bind="field" class="w-full">
          <SelectValue :placeholder="t('disaster.followTarget')" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem v-for="opt in targetOptions" :key="opt.id" :value="opt.id">
            {{ targetOptionLabel(opt) }}
          </SelectItem>
        </SelectContent>
      </Select>
    </FormField>

    <FormField
      v-if="showResourceKind"
      id="add-info-resource-kind"
      v-slot="{ field }"
      :label="t('disaster.resourceKindLabel')"
      required
      :error="errorOf('resourceKind')"
      @blur="touchField('resourceKind')"
    >
      <Select v-model="resourceKind">
        <SelectTrigger v-bind="field" class="w-full">
          <SelectValue :placeholder="t('disaster.resourceKindLabel')" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem v-for="kind in RESOURCE_KINDS" :key="kind" :value="kind">
            {{ t(`disaster.resourceKind.${kind}`) }}
          </SelectItem>
        </SelectContent>
      </Select>
    </FormField>

    <FormField id="add-info-severity" v-slot="{ labelId }" :label="t('disaster.severity')" group>
      <SeverityRadioGroup v-model="severity" :label-id="labelId" />
    </FormField>

    <FormField id="add-info-event-time" v-slot="{ field }" :label="t('disaster.eventTime')">
      <Input v-bind="field" v-model="eventTime" type="datetime-local" />
    </FormField>

    <FormField id="add-info-description" v-slot="{ field }" :label="showResourceKind ? t('disaster.note') : t('disaster.description')">
      <Textarea
        v-bind="field"
        v-model="description"
        :placeholder="t('disaster.descriptionPlaceholder')"
        rows="3"
      />
    </FormField>

    <ObservationPhotoInput v-model="photoFiles" />
  </FormSheet>
</template>
