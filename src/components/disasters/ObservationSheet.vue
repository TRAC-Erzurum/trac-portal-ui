<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { DetailSheet, ObservationCard } from '@/components/shared'
import type { ObservationFeedbackType, RankedObservation, ObservationType } from '@/types/disaster'

const props = defineProps<{
  open: boolean
  observation: RankedObservation | null
  children: RankedObservation[]
  readOnly: boolean
  userFeedbackMap: Record<string, ObservationFeedbackType | null>
  currentUserId?: string
}>()
const emit = defineEmits<{
  'update:open': [value: boolean]
  support: [id: string]
  contradict: [id: string]
  addInformation: [type: ObservationType]
  showOnMap: []
}>()
const { t } = useI18n()
</script>

<template>
  <DetailSheet :open="props.open" :title="props.observation ? t(`disaster.observationType.${props.observation.type}`) : t('disaster.observations')" size="lg" @update:open="emit('update:open', $event)">
    <ObservationCard
      v-if="props.observation"
      :observation="props.observation"
      :children="props.children"
      :read-only="props.readOnly"
      :user-feedback-map="props.userFeedbackMap"
      :current-user-id="props.currentUserId"
      @support="emit('support', $event)"
      @contradict="emit('contradict', $event)"
      @add-information="emit('addInformation', $event)"
      @show-on-map="emit('showOnMap')"
    />
  </DetailSheet>
</template>
