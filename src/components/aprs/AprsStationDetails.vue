<script setup lang="ts">
/** Body of the station box: one station, or all SSIDs of a call sign. Empty values are left out. */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Clock, Gauge, Grid2x2, MessageSquare, Mountain, Navigation2, Package } from 'lucide-vue-next'
import AprsLinkBadge from '@/components/aprs/AprsLinkBadge.vue'
import AprsRoute from '@/components/aprs/AprsRoute.vue'
import AprsSymbol from '@/components/aprs/AprsSymbol.vue'
import { minutesSince } from '@/components/aprs/stationStyle'
import { useFormat } from '@/composables'
import { WGS84ToMaidenhead } from '@/lib/maidenhead'
import type { AprsSelection, AprsStation } from '@/types/aprs'

const props = defineProps<{
  selection: AprsSelection
  /** The selected station, or the stations of the selected call sign. Not empty. */
  stations: AprsStation[]
}>()

const { t } = useI18n()
const { date, dateTime, time, number } = useFormat()

const station = computed(() => (props.selection.type === 'station' ? props.stations[0] : undefined))

/** First to last time of the current run, or the last time alone. */
const heard = computed(() => {
  const current = station.value
  if (!current) return ''
  const last = dateTime(current.lastHeardAt)
  if (!current.heardSince) return last
  const first = dateTime(current.heardSince)
  if (first === last) return last
  return `${first} – ${date(current.heardSince) === date(current.lastHeardAt) ? time(current.lastHeardAt) : last}`
})

/** Shown when the position is older than the last packet by more than a minute. */
const positionAt = computed(() => {
  const current = station.value
  if (!current) return null
  const behind = Date.parse(current.lastHeardAt) - Date.parse(current.positionAt)
  return behind > 60_000 ? dateTime(current.positionAt) : null
})

const stats = computed(() => {
  const current = station.value
  if (!current) return []
  const moving = !!current.speedKmh && minutesSince(current.lastHeardAt) <= 60 && Math.round(current.speedKmh) > 0
  const locator = WGS84ToMaidenhead({ lat: current.latitude, lng: current.longitude }, current.ambiguity > 0 ? 4 : 6)
  return [
    moving && { key: 'speed', icon: Gauge, value: t('aprs.map.speed', { speed: number(Math.round(current.speedKmh!)) }) },
    moving && current.courseDeg !== null && { key: 'course', icon: Navigation2, value: `${number(Math.round(current.courseDeg))}°` },
    current.altitudeM !== null && { key: 'altitude', icon: Mountain, value: `${number(Math.round(current.altitudeM))} m` },
    { key: 'locator', icon: Grid2x2, value: locator },
  ].filter((stat) => !!stat)
})

/** A comment that only repeats the call sign says nothing. */
const comment = computed(() => {
  const current = station.value
  const text = current?.comment?.trim()
  if (!current || !text) return null
  return [current.callSign, current.baseCallSign].includes(text.toUpperCase()) ? null : text
})
</script>

<template>
  <div class="text-sm">
    <template v-if="station">
      <div class="text-[13px] tabular-nums">
        <p class="flex items-center gap-1.5" :title="t('aprs.map.heardRange')">
          <Clock class="size-3.5 shrink-0" aria-hidden="true" />
          <span class="sr-only">{{ t('aprs.map.heardRange') }}:</span>
          {{ heard }}
        </p>
        <p v-if="positionAt" class="text-muted-foreground">{{ t('aprs.map.positionAt', { time: positionAt }) }}</p>
        <ul class="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
          <li
            v-for="stat in stats"
            :key="stat.key"
            class="inline-flex items-center gap-1 whitespace-nowrap"
            :title="t(`aprs.map.stat.${stat.key}`)"
          >
            <component :is="stat.icon" class="size-3.5" aria-hidden="true" />
            <span class="sr-only">{{ t(`aprs.map.stat.${stat.key}`) }}:</span>
            {{ stat.value }}
          </li>
        </ul>
      </div>
      <AprsRoute v-if="station.hops.length" class="mt-2.5" :hops="station.hops" />
      <div v-if="comment" class="mt-2 flex gap-1.5 rounded-md bg-muted px-2 py-1.5 text-[13px] leading-[18px]">
        <MessageSquare class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        <p class="line-clamp-2 min-w-0 [overflow-wrap:anywhere]">{{ comment }}</p>
      </div>
      <p v-if="station.equipment" class="mt-2 flex items-center gap-1.5 text-[13px]">
        <Package class="size-3.5 shrink-0" aria-hidden="true" />
        <RouterLink
          class="min-w-0 truncate text-primary underline underline-offset-4"
          :to="{ path: `/operators/${station.equipment.operatorId}/inventory`, query: { equipment: station.equipment.id } }"
        >
          {{ station.equipment.label }}
        </RouterLink>
      </p>
    </template>
    <ul v-else>
      <li v-for="item in stations" :key="item.callSign" class="flex items-center gap-2 border-t py-1.5 first:border-t-0">
        <AprsSymbol :symbol="item.symbol" :device="item.device" />
        <div class="min-w-0 flex-1">
          <p class="font-mono font-semibold">{{ item.callSign }}</p>
          <p class="text-xs text-muted-foreground">{{ dateTime(item.lastHeardAt) }}</p>
        </div>
        <AprsLinkBadge v-if="item.link" :link="item.link" />
      </li>
    </ul>
  </div>
</template>
