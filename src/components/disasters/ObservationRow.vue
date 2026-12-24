<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ListRow, type ListRowField, type ListRowStatus } from '@/components/shared'
import { getUploadedFileUrl, useFormat } from '@/composables'
import { OBSERVATION_CONFIDENCE_TONE, OBSERVATION_SEVERITY_TONE, OBSERVATION_STATUS_TONE } from '@/lib/status-tones'
import type { RankedObservation } from '@/types/disaster'

const props = defineProps<{ observation: RankedObservation; children: RankedObservation[] }>()
const emit = defineEmits<{ select: [] }>()
const { t } = useI18n()
const { dateTime } = useFormat()
const observation = computed(() => props.observation)
const typeLabel = computed(() => {
  const label = t(`disaster.observationType.${observation.value.type}`)
  return observation.value.type === 'RESOURCE_NEED' && observation.value.resourceKind
    ? `${label} · ${t(`disaster.resourceKind.${observation.value.resourceKind}`)}`
    : label
})
const status = computed<ListRowStatus[]>(() => {
  const items: ListRowStatus[] = []
  if (observation.value.severity) items.push({ label: t(`disaster.severityLevel.${observation.value.severity}`), tone: OBSERVATION_SEVERITY_TONE[observation.value.severity] })
  if (observation.value.groupStatus) items.push({ label: t(`disaster.recordStatus.${observation.value.groupStatus}`), tone: OBSERVATION_STATUS_TONE[observation.value.groupStatus] })
  if (observation.value.confidenceLabel === 'CONFLICTING' || observation.value.confidenceLabel === 'MISLEADING') {
    items.push({ label: t(`disaster.confidence.${observation.value.confidenceLabel}`), tone: OBSERVATION_CONFIDENCE_TONE[observation.value.confidenceLabel] })
  }
  return items
})
const fields = computed<ListRowField[]>(() => [
  { label: t('list.p8.latestUpdate'), value: observation.value.latestFollowUp ? `${t(`disaster.observationType.${observation.value.latestFollowUp.type}`)} · ${dateTime(observation.value.latestFollowUp.eventTime)}` : '—' },
  { label: t('list.p8.votes'), value: `👍 ${observation.value.supportCount}  👎 ${observation.value.contradictCount}` },
])
const photo = computed(() => observation.value.photos?.[0])
const subtitle = computed(() => [observation.value.locationLabel || (observation.value.lat != null && observation.value.lng != null ? `${observation.value.lat.toFixed(4)}, ${observation.value.lng.toFixed(4)}` : ''), dateTime(observation.value.eventTime), observation.value.reporterCallSign || observation.value.reporterEmail || observation.value.createdBy].filter(Boolean).join(' · '))
</script>

<template>
  <ListRow
    :title="typeLabel"
    :subtitle="subtitle"
    :description="observation.description ?? undefined"
    :fields="fields"
    :status="status"
    :dimmed="observation.groupStatus === 'CLOSED' || observation.groupStatus === 'REFUTED'"
    :clickable="true"
    :media="photo ? { src: getUploadedFileUrl(photo.filePath), alt: t('disaster.photos'), count: observation.photos?.length } : undefined"
    @select="emit('select')"
  />
</template>
