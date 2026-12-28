<script setup lang="ts">
/** Body of the station box: one station, or all SSIDs of a call sign. */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import AprsSymbol from '@/components/aprs/AprsSymbol.vue'
import { minutesSince } from '@/components/aprs/stationStyle'
import type { AprsSelection, AprsStation } from '@/types/aprs'

const props = defineProps<{
  selection: AprsSelection
  /** The selected station, or the stations of the selected call sign. Not empty. */
  stations: AprsStation[]
}>()

defineSlots<{
  /** Buttons under the details. */
  actions?: () => unknown
}>()

const { t } = useI18n()

const station = computed(() => (props.selection.type === 'station' ? props.stations[0] : undefined))

const deviceName = computed(() =>
  [station.value?.device?.vendor, station.value?.device?.model].filter(Boolean).join(' '),
)

const heard = computed(() => {
  if (!station.value) return ''
  const minutes = minutesSince(station.value.lastHeardAt)
  if (minutes < 60) return t('aprs.map.heardMinutes', { count: minutes })
  if (minutes < 24 * 60) return t('aprs.map.heardHours', { count: Math.floor(minutes / 60) })
  return t('aprs.map.heardDays', { count: Math.floor(minutes / (24 * 60)) })
})

const speed = computed(() => {
  const current = station.value
  if (!current?.speedKmh || minutesSince(current.lastHeardAt) > 60) return null
  return Math.round(current.speedKmh) || null
})

const ssids = computed(() =>
  props.stations
    .map((item) => Number(item.callSign.split('-')[1] ?? 0))
    .sort((a, b) => a - b)
    .join(', '),
)
</script>

<template>
  <div class="space-y-3 text-sm">
    <div v-if="station" class="flex items-start gap-2">
      <AprsSymbol :symbol="station.symbol" :device="station.device" />
      <div class="min-w-0">
        <p v-if="deviceName" class="font-medium">{{ deviceName }}</p>
        <p class="text-muted-foreground">{{ heard }}</p>
        <p v-if="speed" class="text-muted-foreground">{{ t('aprs.map.speed', { speed }) }}</p>
      </div>
    </div>
    <div v-else class="text-muted-foreground">
      <p>{{ t('aprs.map.stationCount', { count: props.stations.length }) }}</p>
      <p>{{ t('aprs.map.ssidList', { list: ssids }) }}</p>
    </div>
    <slot name="actions" />
  </div>
</template>
