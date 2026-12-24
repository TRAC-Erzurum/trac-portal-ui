<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ListToolbar } from '@/components/shared'
import { withFacetCounts } from '@/lib/filters'
import type {
  ObservationConfidenceLabel,
  ObservationFilters,
  ObservationResourceKind,
  ObservationSeverity,
} from '@/types/disaster'
import type { Facets } from '@/types/facets'

const props = defineProps<{
  values: ObservationFilters
  provinces: string[]
  facets: Facets
}>()

const emit = defineEmits<{ change: [values: Record<string, string>] }>()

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

function options(key: keyof ObservationFilters, allLabel: string, values: string[], label: (value: string) => string) {
  return withFacetCounts(
    [{ value: '', label: allLabel }, ...values.map(value => ({ value, label: label(value) }))],
    props.facets,
    key,
  )
}

const toolbarFilters = computed(() => [
  {
    key: 'openState',
    label: t('disaster.filters.state'),
    value: props.values.openState,
    defaultValue: 'open',
    options: withFacetCounts(
      [
        { value: 'open', label: t('disaster.filters.stateOpen') },
        { value: 'closed', label: t('disaster.filters.stateClosed') },
        { value: 'all', label: t('disaster.filters.stateAll') },
      ],
      props.facets,
      'openState',
    ),
  },
  { key: 'severity', label: t('disaster.severity'), value: props.values.severity, options: options('severity', t('disaster.filters.allSeverities'), SEVERITIES, value => t(`disaster.severityLevel.${value}`)) },
  { key: 'confidence', label: t('disaster.filters.confidence'), value: props.values.confidence, options: options('confidence', t('disaster.filters.allConfidences'), CONFIDENCES, value => t(`disaster.confidence.${value}`)) },
  { key: 'resourceKind', label: t('disaster.filters.resourceKind'), value: props.values.resourceKind, collapses: true, options: options('resourceKind', t('disaster.filters.allResourceKinds'), RESOURCE_KINDS, value => t(`disaster.resourceKind.${value}`)) },
  { key: 'province', label: t('disaster.province'), value: props.values.province, collapses: true, options: options('province', t('disaster.filters.allProvinces'), props.provinces, value => value) },
])
</script>

<template>
  <section :aria-label="t('disaster.filters.ariaLabel')">
    <ListToolbar :filters="toolbarFilters" @change="emit('change', $event)" />
  </section>
</template>
