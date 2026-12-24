<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ChevronRight } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import SectionHeader from '@/components/shared/SectionHeader.vue'
import SegmentedControl from '@/components/shared/SegmentedControl.vue'
import { useFormat } from '@/composables/useFormat'
import { useTokenColor } from '@/composables/useTokenColor'
import { maidenheadToWGS84, validateGridLocator } from '@/lib/maidenhead'
import type { ProfileStats } from '@/types/profile-stats'

const DashboardGeographyMap = defineAsyncComponent(
  () => import('@/components/dashboard/widgets/DashboardGeographyMap.vue'),
)

const PROVINCE_TOTAL = 81
type Layer = 'qso' | 'net'

const props = defineProps<{ stats: ProfileStats }>()

const { t } = useI18n()
const { date } = useFormat()
const tokenColor = useTokenColor()

const qsoProvinces = computed(() => (props.stats.isOwn ? props.stats.qsoProvinces ?? [] : []))
const places = computed(() => props.stats.participationPlaces)

const layerOptions = computed(() => [
  ...(qsoProvinces.value.length ? [{ value: 'qso' as Layer, label: t('stats.map.layerQso') }] : []),
  ...(places.value.length ? [{ value: 'net' as Layer, label: t('stats.map.layerNet') }] : []),
])
// `?layer=qso#map` is how the Logbook strip opens this card (D149).
const route = useRoute()
const chosenLayer = ref<Layer>(route.query.layer === 'net' ? 'net' : 'qso')
const root = useTemplateRef<HTMLElement>('root')
onMounted(() => {
  if (route.hash === '#map') root.value?.scrollIntoView({ block: 'start' })
})
const layer = computed<Layer>(() =>
  layerOptions.value.some((option) => option.value === chosenLayer.value)
    ? chosenLayer.value
    : (layerOptions.value[0]?.value ?? 'net'),
)

const items = computed(() =>
  layer.value === 'qso' ? qsoProvinces.value : places.value,
)
const mapData = computed(() => ({
  cities: items.value.map((item) => ({ city: item.province, count: item.count })),
}))
const cityColors = computed(() => {
  if (layer.value !== 'qso') return undefined
  return Object.fromEntries(
    qsoProvinces.value.map((item) => [item.province, tokenColor(item.confirmed ? 'primary' : 'warning')]),
  )
})

const chosenProvince = ref<string | null>(null)
watch(layer, () => { chosenProvince.value = null })
/** The chosen province, else the one with the highest count. */
const selected = computed(() => {
  const chosen = items.value.find((item) => item.province === chosenProvince.value)
  return chosen ?? [...items.value].sort((a, b) => b.count - a.count)[0] ?? null
})
const selectedQso = computed(() =>
  layer.value === 'qso' ? qsoProvinces.value.find((item) => item.province === selected.value?.province) : undefined,
)

const point = computed(() => {
  const locator = props.stats.location?.trim()
  return locator && validateGridLocator(locator) ? maidenheadToWGS84(locator) : null
})

const headline = computed(() => {
  const n = items.value.length
  if (layer.value === 'qso') return t('stats.map.qsoHeadline', { n, left: PROVINCE_TOTAL - n })
  return t(props.stats.isOwn ? 'stats.map.netHeadline' : 'stats.map.netHeadlineOther', { n })
})

const countText = computed(() => {
  const key = layer.value === 'qso' ? 'stats.map.qsoCount' : 'stats.map.netCount'
  return (n: number) => t(key, { n })
})
</script>

<template>
  <div v-if="layerOptions.length" id="map" ref="root" class="scroll-mt-28">
    <Card as="section">
      <SectionHeader :title="t(props.stats.isOwn ? 'stats.map.title' : 'stats.map.titleOther')" class="mb-0" />
      <SegmentedControl
        v-if="layerOptions.length > 1"
        :model-value="layer"
        :options="layerOptions"
        :aria-label="t('stats.map.title')"
        class="sm:w-fit sm:min-w-96"
        @update:model-value="chosenLayer = $event"
      />
      <p class="text-sm">{{ headline }}</p>

      <div class="grid gap-3 lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start">
        <div class="min-w-0 space-y-2">
          <DashboardGeographyMap
            :data="mapData"
            mode="total"
            :city-colors="cityColors"
            :selected="selected?.province ?? null"
            :point="point"
            :count-text="countText"
            hide-legend
            @select="chosenProvince = $event"
          />
          <ul class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <template v-if="layer === 'qso'">
              <li class="flex items-center gap-1.5">
                <span class="size-3 rounded-sm bg-primary" aria-hidden="true" />{{ t('stats.map.confirmed') }}
              </li>
              <li class="flex items-center gap-1.5">
                <span class="size-3 rounded-sm bg-warning" aria-hidden="true" />{{ t('stats.map.pendingOnly') }}
              </li>
            </template>
            <li v-else>{{ t('stats.map.presentDarker') }}</li>
            <li v-if="point">{{ t(props.stats.isOwn ? 'stats.map.dotOwn' : 'stats.map.dotOther') }}</li>
          </ul>
        </div>

        <div v-if="selected" aria-live="polite" class="space-y-2 rounded-lg border bg-muted/30 p-3">
          <p class="font-semibold">{{ selected.province }}</p>
          <p class="text-sm">{{ countText(selected.count) }}</p>
          <template v-if="selectedQso">
            <p v-if="!selectedQso.confirmed" class="text-sm text-muted-foreground">{{ t('stats.map.unconfirmed') }}</p>
            <ul class="space-y-1 text-sm">
              <li v-for="(qso, index) in selectedQso.recent" :key="index" class="flex justify-between gap-2">
                <span class="font-mono">{{ qso.callSign }}</span>
                <span class="text-muted-foreground">{{ date(qso.date, { utc: true }) }}</span>
              </li>
            </ul>
            <Button as-child variant="outline" size="sm">
              <RouterLink to="/logbook">
                {{ t('stats.map.openLogbook') }}
                <ChevronRight class="size-4" aria-hidden="true" />
              </RouterLink>
            </Button>
          </template>
        </div>
      </div>
    </Card>
  </div>
</template>
