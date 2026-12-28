<script setup lang="ts">
/** The one map control for the base map and the layers, a picture of the current base map. */
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMediaQuery } from '@vueuse/core'
import { ChevronDown, Navigation, RadioTower } from 'lucide-vue-next'
import LowSheet from '@/components/shared/LowSheet.vue'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { APRS_CLASS_COLORS, APRS_DEVICE_CLASSES, APRS_STALE_COLOR } from '@/components/aprs/stationStyle'
import { baseThumbnailUrl, MAP_BASE_LAYERS, type MapBaseLayer } from '@/lib/map-base'
import { useThemeStore } from '@/stores/theme'

defineProps<{
  /** Whether the APRS tile is offered. */
  aprsAvailable: boolean
}>()

const baseLayer = defineModel<MapBaseLayer>('baseLayer', { required: true })
const channels = defineModel<boolean>('channels', { required: true })
const aprs = defineModel<boolean>('aprs', { required: true })

const { t } = useI18n()
const themeStore = useThemeStore()
const isDesktop = useMediaQuery('(min-width: 1024px)')
const open = ref(false)
const colorsOpen = ref(false)

const BASE_LABELS: Record<MapBaseLayer, string> = {
  standard: 'map.baseStandard',
  satellite: 'map.baseSatellite',
  terrain: 'map.baseTerrain',
}

const thumbnail = (layer: MapBaseLayer) => baseThumbnailUrl(layer, themeStore.effectiveTheme === 'dark')

const baseTiles = computed(() => MAP_BASE_LAYERS.map((layer) => ({
  key: layer,
  label: t(BASE_LABELS[layer]),
  image: thumbnail(layer),
  icon: null,
  selected: baseLayer.value === layer,
  select: () => { baseLayer.value = layer },
})))

const layerTiles = (aprsAvailable: boolean) => [
  {
    key: 'channels',
    label: t('map.channelsLayer'),
    image: thumbnail('standard'),
    icon: RadioTower,
    selected: channels.value,
    select: () => { channels.value = !channels.value },
  },
  ...(aprsAvailable
    ? [{
        key: 'aprs',
        label: t('aprs.map.layer'),
        image: thumbnail('standard'),
        icon: Navigation,
        selected: aprs.value,
        select: () => { aprs.value = !aprs.value },
      }]
    : []),
]

const TRIGGER_CLASS =
  'block size-16 overflow-hidden rounded-lg border-2 border-background bg-muted shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
</script>

<template>
  <!-- The popover root renders no element, so this one takes the position classes. -->
  <div>
    <component :is="isDesktop ? Popover : 'div'" v-bind="isDesktop ? { open, 'onUpdate:open': (value: boolean) => (open = value) } : {}">
      <component :is="isDesktop ? PopoverTrigger : 'div'" v-bind="isDesktop ? { asChild: true } : {}">
        <button
          type="button"
          :class="TRIGGER_CLASS"
          :aria-label="t('map.layers')"
          :aria-expanded="open"
          @click="!isDesktop && (open = true)"
        >
          <img :src="thumbnail(baseLayer)" alt="" class="size-full object-cover" />
        </button>
      </component>

      <component
        :is="isDesktop ? PopoverContent : LowSheet"
        v-bind="isDesktop
          ? { side: 'top', align: 'start', class: 'w-72 p-3' }
          : { open, title: t('map.layers'), 'onUpdate:open': (value: boolean) => (open = value) }"
      >
        <div class="space-y-3">
          <div
            v-for="row in [
              { key: 'base', title: t('map.baseMap'), tiles: baseTiles },
              { key: 'layers', title: t('map.layers'), tiles: layerTiles(aprsAvailable) },
            ]"
            :key="row.key"
            role="group"
            :aria-label="row.title"
          >
            <p class="mb-1.5 text-xs font-medium text-muted-foreground">{{ row.title }}</p>
            <div class="grid grid-cols-3 gap-2">
              <button
                v-for="tile in row.tiles"
                :key="tile.key"
                type="button"
                class="group flex min-w-0 flex-col items-center gap-1 text-xs focus-visible:outline-none"
                :aria-pressed="tile.selected"
                @click="tile.select"
              >
                <span
                  class="relative flex aspect-square w-full max-w-20 items-center justify-center overflow-hidden rounded-lg border-2 bg-muted group-focus-visible:ring-2 group-focus-visible:ring-ring"
                  :class="tile.selected ? 'border-primary' : 'border-transparent'"
                >
                  <img :src="tile.image" alt="" class="absolute inset-0 size-full object-cover" />
                  <span v-if="tile.icon" class="relative flex size-8 items-center justify-center rounded-full border bg-background/90">
                    <component :is="tile.icon" class="size-4" aria-hidden="true" />
                  </span>
                </span>
                <span class="w-full truncate text-center" :class="tile.selected && 'font-medium'">{{ tile.label }}</span>
              </button>
            </div>
          </div>

          <div v-if="aprsAvailable && aprs">
            <button
              type="button"
              class="flex w-full items-center justify-between rounded-md py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              :aria-expanded="colorsOpen"
              @click="colorsOpen = !colorsOpen"
            >
              {{ t('aprs.map.colors') }}
              <ChevronDown class="size-4 transition-transform" :class="colorsOpen && 'rotate-180'" aria-hidden="true" />
            </button>
            <ul v-if="colorsOpen" class="mt-1 space-y-1 text-xs">
              <li v-for="deviceClass in APRS_DEVICE_CLASSES" :key="deviceClass" class="flex items-center gap-2">
                <span class="size-3 shrink-0 rounded-full" :style="{ backgroundColor: APRS_CLASS_COLORS[deviceClass][0] }" aria-hidden="true" />
                {{ t(`aprs.map.class.${deviceClass}`) }}
              </li>
              <li class="flex items-center gap-2">
                <span class="size-3 shrink-0 rounded-full" :style="{ backgroundColor: APRS_STALE_COLOR }" aria-hidden="true" />
                {{ t('aprs.map.olderThanHour') }}
              </li>
            </ul>
          </div>
        </div>
      </component>
    </component>
  </div>
</template>
