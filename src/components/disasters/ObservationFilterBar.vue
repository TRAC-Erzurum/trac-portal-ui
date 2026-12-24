<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ListToolbar } from '@/components/shared'
import type {
  ObservationConfidenceLabel,
  ObservationFilters,
  ObservationResourceKind,
  ObservationSeverity,
} from '@/types/disaster'

const props = defineProps<{
  provinces: string[]
}>()

const filters = defineModel<ObservationFilters>({ required: true })

const { t } = useI18n()

const SEVERITIES: ObservationSeverity[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
const CONFIDENCES: ObservationConfidenceLabel[] = [
  'LIKELY_TRUE',
  'NEEDS_CONFIRMATION',
  'CONFLICTING',
  'MISLEADING',
]
const RESOURCE_KINDS: ObservationResourceKind[] = [
  'WATER',
  'FOOD',
  'SHELTER',
  'MEDICAL_SUPPLIES',
  'ENERGY',
  'PERSONNEL',
  'OTHER',
]

function update(values: Record<string, string>) {
  filters.value = { ...filters.value, ...values, district: 'all' } as ObservationFilters
}

const toolbarFilters = computed(() => [
  { key: 'openState', label: t('disaster.filters.state'), value: filters.value.openState, defaultValue: 'open', options: [
    { value: 'open', label: t('disaster.filters.stateOpen') }, { value: 'closed', label: t('disaster.filters.stateClosed') }, { value: 'all', label: t('disaster.filters.stateAll') },
  ] },
  { key: 'severity', label: t('disaster.severity'), value: filters.value.severity, options: [
    { value: 'all', label: t('disaster.filters.allSeverities') }, ...SEVERITIES.map(value => ({ value, label: t(`disaster.severityLevel.${value}`) })),
  ] },
  { key: 'confidence', label: t('disaster.filters.confidence'), value: filters.value.confidence, options: [
    { value: 'all', label: t('disaster.filters.allConfidences') }, ...CONFIDENCES.map(value => ({ value, label: t(`disaster.confidence.${value}`) })),
  ] },
  { key: 'resourceKind', label: t('disaster.filters.resourceKind'), value: filters.value.resourceKind, collapses: true, options: [
    { value: 'all', label: t('disaster.filters.allResourceKinds') }, ...RESOURCE_KINDS.map(value => ({ value, label: t(`disaster.resourceKind.${value}`) })),
  ] },
  { key: 'province', label: t('disaster.province'), value: filters.value.province, collapses: true, options: [
    { value: 'all', label: t('disaster.filters.allProvinces') }, ...props.provinces.map(value => ({ value, label: value })),
  ] },
])
</script>

<template>
  <section :aria-label="t('disaster.filters.ariaLabel')">
    <ListToolbar :filters="toolbarFilters" @change="update" />
  </section>
</template>
