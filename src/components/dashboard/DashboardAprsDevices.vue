<script setup lang="ts">
/** The viewer's own devices; positions come from the map's station list. */
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { MapPin, Satellite } from 'lucide-vue-next'
import AprsSymbol from '@/components/aprs/AprsSymbol.vue'
import { EmptyState } from '@/components/shared'
import IconButton from '@/components/shared/IconButton.vue'
import DashboardMap, { type DashboardMapMarker } from './DashboardMap.vue'
import DashboardWidget from './widgets/DashboardWidget.vue'
import { useFormat } from '@/composables'
import { useAprsStations } from '@/composables/useAprsStations'
import type { AprsDevice } from '@/types/aprs'
import { useRouter } from 'vue-router'

const props = defineProps<{
  devices: AprsDevice[]
  hideMap: boolean
}>()
const emit = defineEmits<{ markers: [markers: DashboardMapMarker[]] }>()

const { t } = useI18n()
const { dateTime } = useFormat()
const router = useRouter()
const { stations, ownOlder } = useAprsStations()

const positions = computed(
  () =>
    new Map(
      [...stations.value, ...ownOlder.value]
        .filter((station) => station.own)
        .map((station) => [station.callSign, station]),
    ),
)

const markers = computed<DashboardMapMarker[]>(() =>
  [...positions.value.values()].map((station) => ({
    key: `aprs-${station.callSign}`,
    kind: 'aprs',
    lat: station.latitude,
    lng: station.longitude,
    tooltip: station.callSign,
  })),
)
watch(markers, (value) => emit('markers', value), { immediate: true })

const showOnMap = (callSign: string) => void router.push({ name: 'map', query: { station: callSign } })
</script>

<template>
  <DashboardWidget :icon="Satellite" :title="t('aprs.title')">
    <EmptyState v-if="!props.devices.length" compact :icon="Satellite" :message="t('aprs.noDevices')" />
    <ul v-else class="px-2">
      <li
        v-for="device in props.devices"
        :key="device.id"
        class="flex items-center gap-2 border-b border-border px-1.5 py-2 last:border-b-0"
      >
        <AprsSymbol :symbol="device.lastSymbol" :device="device.lastDevice" />
        <div class="min-w-0 flex-1">
          <p class="truncate font-mono text-sm font-semibold">{{ device.callSign }}</p>
          <p class="text-sm text-muted-foreground tabular-nums">
            {{ device.lastHeardAt ? dateTime(device.lastHeardAt) : t('aprs.neverHeard') }}
          </p>
        </div>
        <IconButton
          v-if="positions.has(device.callSign)"
          :label="t('aprs.dashboard.showOnMap')"
          size="icon-sm"
          @click="showOnMap(device.callSign)"
        >
          <MapPin class="size-4" aria-hidden="true" />
        </IconButton>
      </li>
    </ul>
    <template v-if="!props.hideMap && markers.length" #footer>
      <DashboardMap class="flex-1 border-t" :markers="markers" />
    </template>
  </DashboardWidget>
</template>
