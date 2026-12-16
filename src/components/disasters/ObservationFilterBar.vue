<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import type {
  ObservationConfidenceLabel,
  ObservationFilters,
  ObservationResourceKind,
  ObservationSeverity,
} from '@/types/disaster'

defineProps<{
  provinces: string[]
  districts: string[]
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

const hasActiveFilter = computed(() => {
  const f = filters.value
  return (
    f.severity !== 'all' ||
    f.confidence !== 'all' ||
    f.openState !== 'open' ||
    f.resourceKind !== 'all' ||
    f.province !== 'all' ||
    f.district !== 'all'
  )
})

function update<K extends keyof ObservationFilters>(key: K, value: unknown) {
  const next = { ...filters.value, [key]: value } as ObservationFilters
  // A district only makes sense inside the selected province.
  if (key === 'province') next.district = 'all'
  filters.value = next
}

function reset() {
  filters.value = {
    severity: 'all',
    confidence: 'all',
    openState: 'open',
    resourceKind: 'all',
    province: 'all',
    district: 'all',
  }
}
</script>

<template>
  <section :aria-label="t('disaster.filters.ariaLabel')" class="space-y-2">
    <div class="flex flex-wrap items-center gap-2">
      <Select :model-value="filters.openState" @update:model-value="(v) => update('openState', v)">
        <SelectTrigger class="w-full sm:w-auto flex-1 min-w-[120px]" :aria-label="t('disaster.filters.state')">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="open">{{ t('disaster.filters.stateOpen') }}</SelectItem>
          <SelectItem value="closed">{{ t('disaster.filters.stateClosed') }}</SelectItem>
          <SelectItem value="all">{{ t('disaster.filters.stateAll') }}</SelectItem>
        </SelectContent>
      </Select>

      <Select :model-value="filters.severity" @update:model-value="(v) => update('severity', v)">
        <SelectTrigger class="w-full sm:w-auto flex-1 min-w-[120px]" :aria-label="t('disaster.severity')">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{{ t('disaster.filters.allSeverities') }}</SelectItem>
          <SelectItem v-for="s in SEVERITIES" :key="s" :value="s">
            {{ t(`disaster.severityLevel.${s}`) }}
          </SelectItem>
        </SelectContent>
      </Select>

      <Select :model-value="filters.confidence" @update:model-value="(v) => update('confidence', v)">
        <SelectTrigger class="w-full sm:w-auto flex-1 min-w-[120px]" :aria-label="t('disaster.filters.confidence')">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{{ t('disaster.filters.allConfidences') }}</SelectItem>
          <SelectItem v-for="c in CONFIDENCES" :key="c" :value="c">
            {{ t(`disaster.confidence.${c}`) }}
          </SelectItem>
        </SelectContent>
      </Select>

      <Select :model-value="filters.resourceKind" @update:model-value="(v) => update('resourceKind', v)">
        <SelectTrigger class="w-full sm:w-auto flex-1 min-w-[120px]" :aria-label="t('disaster.filters.resourceKind')">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{{ t('disaster.filters.allResourceKinds') }}</SelectItem>
          <SelectItem v-for="k in RESOURCE_KINDS" :key="k" :value="k">
            {{ t(`disaster.resourceKind.${k}`) }}
          </SelectItem>
        </SelectContent>
      </Select>

      <Select
        v-if="provinces.length > 0"
        :model-value="filters.province"
        @update:model-value="(v) => update('province', v)"
      >
        <SelectTrigger class="w-full sm:w-auto flex-1 min-w-[120px]" :aria-label="t('disaster.province')">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{{ t('disaster.filters.allProvinces') }}</SelectItem>
          <SelectItem v-for="p in provinces" :key="p" :value="p">{{ p }}</SelectItem>
        </SelectContent>
      </Select>

      <Select
        v-if="districts.length > 0"
        :model-value="filters.district"
        @update:model-value="(v) => update('district', v)"
      >
        <SelectTrigger class="w-full sm:w-auto flex-1 min-w-[120px]" :aria-label="t('disaster.district')">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{{ t('disaster.filters.allDistricts') }}</SelectItem>
          <SelectItem v-for="d in districts" :key="d" :value="d">{{ d }}</SelectItem>
        </SelectContent>
      </Select>

      <Button v-if="hasActiveFilter" variant="ghost" size="sm" class="px-2" @click="reset">
        {{ t('disaster.filters.reset') }}
      </Button>
    </div>
  </section>
</template>
