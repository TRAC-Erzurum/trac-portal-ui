<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { WGS84ToMaidenhead } from '@/lib/maidenhead'
import {
  loadProvinces,
  MAP_HEIGHT,
  MAP_WIDTH,
  project,
  unproject,
  type Province,
} from './turkeyMap'
import MapInfoButton from '@/components/shared/MapInfoButton.vue'

const { t } = useI18n()

/** 4-character or 6-character locator, the third pair in lower case. */
function locatorOf(lat: number, lon: number, length: 4 | 6 = 6): string {
  const locator = WGS84ToMaidenhead({ lat, lng: lon }, length)
  return locator.slice(0, 4) + locator.slice(4).toLowerCase()
}

const step = (from: number, to: number, size: number) =>
  Array.from({ length: Math.floor((to - from) / size) + 1 }, (_, index) => from + index * size)

const meridians = step(26, 44, 2).map((lon) => project(lon, 39).x)
const parallels = step(36, 42, 1).map((lat) => project(35, lat).y)
const squares = step(26, 42, 2).flatMap((lon) =>
  step(36, 41, 1).map((lat) => {
    const { x, y } = project(lon, lat)
    return { x: x + 3, y: y - 4, label: locatorOf(lat + 0.5, lon + 1, 4) }
  }),
)
const provinces = shallowRef<Province[]>([])
/** The point selected by the user on the map. */
const chosen = ref<{ lat: number; lon: number; province: string } | null>(null)
const readout = computed(() => {
  const point = chosen.value
  return {
    locator: point ? locatorOf(point.lat, point.lon) : '—',
    coordinate: point ? `${point.lat.toFixed(3)}, ${point.lon.toFixed(3)}` : '—',
    province: point?.province || '—',
  }
})

const pin = computed(() => chosen.value && project(chosen.value.lon, chosen.value.lat))

const svg = useTemplateRef<SVGSVGElement>('svg')

function pick(event: MouseEvent) {
  const matrix = svg.value?.getScreenCTM()
  if (!matrix) return
  const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
  const province = (event.target as Element).getAttribute('data-name') ?? ''
  chosen.value = { ...unproject(x, y), province }
}

onMounted(async () => {
  try {
    provinces.value = await loadProvinces()
  } catch {
    // The map keeps its grid; clicks still work without province boundaries.
  }
})
</script>

<template>
  <section id="harita" class="lp-sand">
    <div class="lp-wrap">
      <h2>{{ t('landing.qth.title') }}</h2>
      <p>{{ t('landing.qth.text') }}</p>

      <div class="lp-qth">
        <div class="lp-qth-bar">
          <router-link
            class="lp-btn"
            :to="chosen ? { path: '/map', query: { locator: readout.locator } } : '/map'"
          >
            {{ t('landing.qth.fullMap') }}
          </router-link>
        </div>

        <div class="lp-trbox">
          <svg
            ref="svg"
            class="lp-tr"
            :viewBox="`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`"
            role="img"
            :aria-label="t('landing.qth.mapName')"
            @click="pick"
          >
            <path
              v-for="province in provinces"
              :key="province.name"
              class="lp-il"
              :d="province.d"
              :data-name="province.name"
            />

            <g
              pointer-events="none"
              style="stroke: var(--lp-forest); fill: var(--lp-forest)"
              font-family="IBM Plex Mono, monospace"
              font-size="11"
            >
              <line
                v-for="x in meridians"
                :key="`x${x}`"
                :x1="x"
                y1="0"
                :x2="x"
                :y2="MAP_HEIGHT"
                stroke-width=".7"
                opacity=".5"
              />
              <line
                v-for="y in parallels"
                :key="`y${y}`"
                x1="0"
                :y1="y"
                :x2="MAP_WIDTH"
                :y2="y"
                stroke-width=".7"
                opacity=".5"
              />
              <text
                v-for="square in squares"
                :key="square.label"
                class="lp-sq"
                :x="square.x"
                :y="square.y"
                opacity=".75"
              >
                {{ square.label }}
              </text>
            </g>

            <circle v-if="pin" pointer-events="none" :cx="pin.x" :cy="pin.y" r="6" style="fill: var(--lp-ink)" />
          </svg>
          <MapInfoButton class="lp-src lp-src-btn" />
        </div>

        <div class="lp-read" aria-live="polite">
          <div>
            <span class="lp-engr">Locator</span>
            <b>{{ readout.locator }}</b>
          </div>
          <div>
            <span class="lp-engr">{{ t('landing.qth.coordinate') }}</span>
            <b>{{ readout.coordinate }}</b>
          </div>
          <div>
            <span class="lp-engr">{{ t('landing.qth.province') }}</span>
            <b>{{ readout.province }}</b>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
