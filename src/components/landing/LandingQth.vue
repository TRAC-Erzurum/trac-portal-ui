<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { maidenheadToWGS84, WGS84ToMaidenhead } from '@/lib/maidenhead'
import {
  ERZURUM,
  haversineKm,
  loadProvinces,
  MAP_HEIGHT,
  MAP_WIDTH,
  project,
  unproject,
  type Province,
} from './turkeyMap'
import MapSourceInfo from './MapSourceInfo.vue'

const { t } = useI18n()

const LOCATOR_PATTERN = /^[A-R]{2}\d{2}([A-X]{2})?$/

/** 4-character or 6-character locator, the third pair in lower case. */
function locatorOf(lat: number, lon: number, length: 4 | 6 = 6): string {
  const locator = WGS84ToMaidenhead({ lat, lng: lon }, length)
  return locator.slice(0, 4) + locator.slice(4).toLowerCase()
}

const step = (from: number, to: number, size: number) =>
  Array.from({ length: Math.floor((to - from) / size) + 1 }, (_, index) => from + index * size)

const meridians = step(26, 44, 2).map((lon) => project(lon, ERZURUM.lat).x)
const parallels = step(36, 42, 1).map((lat) => project(ERZURUM.lon, lat).y)
const squares = step(26, 42, 2).flatMap((lon) =>
  step(36, 41, 1).map((lat) => {
    const { x, y } = project(lon, lat)
    return { x: x + 3, y: y - 4, label: locatorOf(lat + 0.5, lon + 1, 4) }
  }),
)
const erzurum = project(ERZURUM.lon, ERZURUM.lat)

const provinces = shallowRef<Province[]>([])
/** The chosen point; until there is one, the readout shows Erzurum. */
const chosen = ref<{ lat: number; lon: number; province: string } | null>(null)
const query = ref('')
const error = ref<'formatError' | 'outsideError' | null>(null)

const readout = computed(() => {
  const point = chosen.value ?? { ...ERZURUM, province: 'Erzurum' }
  return {
    locator: locatorOf(point.lat, point.lon),
    coordinate: `${point.lat.toFixed(3)}, ${point.lon.toFixed(3)}`,
    distance: `${Math.round(haversineKm(point, ERZURUM))} km`,
    province: point.province || '—',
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
  error.value = null
}

function find() {
  const value = query.value.trim().toUpperCase()
  if (!LOCATOR_PATTERN.test(value)) {
    error.value = 'formatError'
    return
  }
  const { lat, lng } = maidenheadToWGS84(value)
  const { x, y } = project(lng, lat)
  if (x < 0 || x > MAP_WIDTH || y < 0 || y > MAP_HEIGHT) {
    error.value = 'outsideError'
    return
  }
  error.value = null
  chosen.value = { lat, lon: lng, province: '' }
}

onMounted(async () => {
  try {
    provinces.value = await loadProvinces()
  } catch {
    // The map keeps its grid and the Erzurum dot; the form works without provinces.
  }
})
</script>

<template>
  <section id="harita" class="lp-sand">
    <div class="lp-wrap">
      <div class="lp-ref"><b>C3</b>Locator</div>
      <h2>{{ t('landing.qth.title') }}</h2>
      <p>{{ t('landing.qth.text') }}</p>

      <div class="lp-qth">
        <form @submit.prevent="find">
          <label class="lp-engr" for="lp-locator">{{ t('landing.qth.search') }}</label>
          <input id="lp-locator" v-model="query" maxlength="6" placeholder="KN41" autocomplete="off" />
          <button type="submit" class="lp-btn">
            {{ t('landing.qth.show') }}
          </button>
          <span class="lp-mono" aria-live="polite">{{ error ? t(`landing.qth.${error}`) : '' }}</span>
        </form>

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

            <g pointer-events="none">
              <circle :cx="erzurum.x" :cy="erzurum.y" r="7" style="fill: var(--lp-red)" />
              <text
                :x="erzurum.x"
                :y="erzurum.y"
                dy="-13"
                text-anchor="middle"
                style="fill: var(--lp-ink)"
                font-family="IBM Plex Mono, monospace"
                font-weight="600"
                font-size="19"
              >
                Erzurum
              </text>
              <template v-if="pin">
                <path
                  :d="`M${erzurum.x} ${erzurum.y}L${pin.x} ${pin.y}`"
                  style="stroke: var(--lp-ink); fill: none"
                  stroke-width="2"
                  stroke-dasharray="7 5"
                />
                <circle :cx="pin.x" :cy="pin.y" r="6" style="fill: var(--lp-ink)" />
              </template>
            </g>
          </svg>
          <MapSourceInfo />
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
            <span class="lp-engr">{{ t('landing.qth.distance') }}</span>
            <b>{{ readout.distance }}</b>
          </div>
          <div>
            <span class="lp-engr">{{ t('landing.qth.province') }}</span>
            <b>{{ readout.province }}</b>
          </div>
        </div>
      </div>
      <router-link class="lp-open" :to="{ path: '/map', query: { locator: readout.locator } }">
        {{ t('landing.qth.openMap') }}
      </router-link>
    </div>
  </section>
</template>
