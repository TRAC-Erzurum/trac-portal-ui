<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { AlertTriangle, ChevronRight, Clock, Siren } from 'lucide-vue-next'
import ObservationTypeButtons from '@/components/disasters/ObservationTypeButtons.vue'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { formatDateTime } from '@/lib/formatters'
import { ROOT_OBSERVATION_TYPES } from '@/lib/observation-hierarchy'
import { OBSERVATION_SEVERITY_TONE } from '@/lib/status-tones'
import { TONE_TEXT_CLASS } from '@/lib/tone'
import { cn } from '@/lib/utils'
import type { DisasterWithStats, ObservationType } from '@/types/disaster'

const props = defineProps<{
  disaster: DisasterWithStats
}>()

const emit = defineEmits<{
  'add-observation': [disasterId: string, type: ObservationType]
}>()

const { t, locale } = useI18n()

const typeLabel = computed(() => t(`disaster.disasterType.${props.disaster.type}`))

const detailLink = computed(() => `/disasters/${props.disaster.id}`)

const stats = computed(() => props.disaster.stats)

const lastUpdateLabel = computed(() => {
  if (stats.value.lastObservationAt) {
    return formatDateTime(stats.value.lastObservationAt, locale.value)
  }
  return t('disaster.observationsEmpty')
})

function handleTypeSelect(type: ObservationType) {
  emit('add-observation', props.disaster.id, type)
}
</script>

<template>
  <Card class="w-full">
    <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-x-4 gap-y-2">
      <div class="flex items-start gap-3 min-w-0">
        <Siren class="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" aria-hidden="true" />
        <div class="min-w-0">
          <RouterLink
            :to="detailLink"
            class="block truncate rounded-sm font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            :title="disaster.name"
          >
            {{ disaster.name }}
          </RouterLink>
          <p class="mt-0.5 text-sm text-muted-foreground truncate">{{ typeLabel }}</p>
        </div>
      </div>

      <div class="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0">
        <Clock class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{{ t('disaster.lastUpdate') }}:</span>
        <span class="text-foreground">{{ lastUpdateLabel }}</span>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
      <div class="flex items-baseline gap-1.5">
        <span class="text-lg font-semibold leading-none tabular-nums">{{ stats.rootCount }}</span>
        <span class="text-xs text-muted-foreground">{{ t('disaster.statIncidents') }}</span>
      </div>
      <div class="flex items-baseline gap-1.5">
        <span class="text-lg font-semibold leading-none tabular-nums">{{ stats.observationCount }}</span>
        <span class="text-xs text-muted-foreground">{{ t('disaster.statReports') }}</span>
      </div>
      <div v-if="stats.severityCounts.CRITICAL > 0" class="flex items-baseline gap-1.5">
        <span :class="cn('text-lg font-semibold leading-none tabular-nums', TONE_TEXT_CLASS[OBSERVATION_SEVERITY_TONE.CRITICAL])">{{ stats.severityCounts.CRITICAL }}</span>
        <span class="text-xs text-muted-foreground">{{ t('disaster.severityLevel.CRITICAL') }}</span>
      </div>
      <div v-if="stats.severityCounts.HIGH > 0" class="flex items-baseline gap-1.5">
        <span :class="cn('text-lg font-semibold leading-none tabular-nums', TONE_TEXT_CLASS[OBSERVATION_SEVERITY_TONE.HIGH])">{{ stats.severityCounts.HIGH }}</span>
        <span class="text-xs text-muted-foreground">{{ t('disaster.severityLevel.HIGH') }}</span>
      </div>
      <div
        v-if="stats.conflictingCount > 0"
        class="flex items-center gap-1.5 text-warning-strong"
        :title="t('disaster.conflictingInfo')"
      >
        <AlertTriangle class="h-4 w-4 shrink-0" aria-hidden="true" />
        <span class="text-lg font-semibold leading-none tabular-nums">{{ stats.conflictingCount }}</span>
        <span class="text-xs">{{ t('disaster.statConflicting') }}</span>
      </div>
    </div>

    <div>
      <ObservationTypeButtons
        :types="ROOT_OBSERVATION_TYPES"
        :label="t('disaster.createObservationPrompt')"
        variant="card"
        @select="handleTypeSelect"
      />
    </div>

    <div class="flex items-center justify-end gap-2 pt-2 border-t">
      <Button as-child variant="ghost" size="sm" class="h-7 px-2 text-3xs">
        <RouterLink :to="detailLink">
          <ChevronRight class="h-3.5 w-3.5 mr-1.5" />
          {{ t('common.detail') }}
        </RouterLink>
      </Button>
    </div>
  </Card>
</template>
