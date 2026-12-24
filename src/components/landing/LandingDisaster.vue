<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { observeTopo } from './topoCanvas'

const { t } = useI18n()

/** Marker letter and color class per observation type, in chip order. */
const TYPES = {
  rubble: { mark: 'E', tone: 'lp-k' },
  road: { mark: 'Y', tone: '' },
  injured: { mark: '+', tone: 'lp-k' },
  resource: { mark: 'S', tone: 'lp-f' },
  assembly: { mark: 'T', tone: 'lp-f' },
} as const

type ObservationType = keyof typeof TYPES

interface Observation {
  id: number
  type: ObservationType
  /** Position on the map, as fractions of its width and height. */
  x: number
  y: number
  added: boolean
  seen: boolean
}

const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F']
const ROWS = [1, 2, 3, 4]
const FLOW = ['flowOpen', 'flowSent', 'flowArrived', 'flowMet'] as const

const START: [ObservationType, number, number][] = [
  ['assembly', 0.2, 0.3],
  ['road', 0.52, 0.52],
  ['resource', 0.74, 0.66],
  ['rubble', 0.4, 0.6],
]

// Local demo only: nothing here is saved or requested.
const observations = ref<Observation[]>(
  START.map(([type, x, y], id) => ({
    id,
    type,
    x,
    y,
    added: false,
    seen: false,
  })),
)
const selectedId = ref(START.length - 1)
const armed = ref<ObservationType | null>(null)
const flow = ref(1)

const newestFirst = computed(() => [...observations.value].reverse())
const selected = computed(() => observations.value.find((item) => item.id === selectedId.value)!)

function gridRef({ x, y }: Observation): string {
  return `${COLUMNS[Math.min(5, Math.floor(x * 6))]}${Math.min(3, Math.floor(y * 4)) + 1}`
}

const map = useTemplateRef<HTMLDivElement>('map')
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')

function arm(type: ObservationType) {
  armed.value = armed.value === type ? null : type
  if (armed.value && window.innerWidth < 1000) map.value?.scrollIntoView({ block: 'center' })
}

function addAt(event: MouseEvent) {
  if (!armed.value || !map.value) return
  const box = map.value.getBoundingClientRect()
  const id = observations.value.length
  observations.value.push({
    id,
    type: armed.value,
    x: (event.clientX - box.left) / box.width,
    y: (event.clientY - box.top) / box.height,
    added: true,
    seen: false,
  })
  selectedId.value = id
  armed.value = null
}

let stopTopo: (() => void) | undefined
onMounted(() => {
  if (canvas.value) stopTopo = observeTopo(canvas.value)
})
onBeforeUnmount(() => stopTopo?.())
</script>

<template>
  <section id="afet" class="lp-sand">
    <div class="lp-wrap">
      <div class="lp-ref"><b>A1</b>{{ t('landing.disaster.ref') }}</div>
      <h2>{{ t('landing.disaster.title') }}</h2>
      <p>{{ t('landing.disaster.text') }}</p>

      <div class="lp-chips">
        <button
          v-for="(_, type) in TYPES"
          :key="type"
          type="button"
          class="lp-chip"
          :aria-pressed="armed === type"
          @click="arm(type)"
        >
          {{ t(`landing.disaster.${type}`) }}
        </button>
      </div>

      <div class="lp-field">
        <div ref="map" class="lp-map" :class="{ 'lp-adding': armed }" @click="addAt">
          <canvas ref="canvas" role="img" :aria-label="t('landing.disaster.mapName')" />
          <span
            v-for="(letter, index) in COLUMNS"
            :key="letter"
            class="lp-axis"
            aria-hidden="true"
            :style="{ left: `${((index + 0.5) / 6) * 100}%`, top: '2px' }"
          >
            {{ letter }}
          </span>
          <span
            v-for="row in ROWS"
            :key="row"
            class="lp-axis"
            aria-hidden="true"
            :style="{ left: '2px', top: `${((row - 0.5) / 4) * 100}%` }"
          >
            {{ row }}
          </span>
          <button
            v-for="item in observations"
            :key="item.id"
            type="button"
            class="lp-mk"
            :class="TYPES[item.type].tone"
            :style="{ left: `${item.x * 100}%`, top: `${item.y * 100}%` }"
            :aria-label="`${t(`landing.disaster.${item.type}`)}, ${gridRef(item)}`"
            :aria-pressed="item.id === selectedId"
            @click.stop="selectedId = item.id"
          >
            {{ TYPES[item.type].mark }}
          </button>
        </div>

        <div class="lp-panel">
          <div>
            <span class="lp-engr">{{ t('landing.disaster.observations') }}</span>
            <div class="lp-list">
              <button
                v-for="item in newestFirst"
                :key="item.id"
                type="button"
                class="lp-obs"
                :aria-pressed="item.id === selectedId"
                @click="selectedId = item.id"
              >
                <span class="lp-mk" :class="TYPES[item.type].tone" aria-hidden="true">{{ TYPES[item.type].mark }}</span>
                <span>
                  <b>{{ t(`landing.disaster.${item.type}`) }}</b>
                  <small>{{
                    item.added ? t('landing.disaster.justAdded') : t(`landing.disaster.${item.type}Note`)
                  }}</small>
                </span>
                <span class="lp-mono">{{ gridRef(item) }}</span>
              </button>
            </div>
          </div>

          <div aria-live="polite">
            <b style="font: 600 18px var(--lp-cond)">
              {{ t(`landing.disaster.${selected.type}`) }} ·
              {{ gridRef(selected) }}
            </b>
            <div style="margin-top: 6px; display: flex; gap: 10px; flex-wrap: wrap; align-items: center">
              <button
                type="button"
                class="lp-chip"
                :aria-pressed="selected.seen"
                @click="selected.seen = !selected.seen"
              >
                {{ t('landing.disaster.seenToo') }}
              </button>
              <span class="lp-mono">{{ selected.seen ? t('landing.disaster.verified') : '' }}</span>
            </div>
          </div>

          <div style="border: 0">
            <span class="lp-engr">{{ t('landing.disaster.flowTitle') }}</span>
            <div class="lp-flow" style="margin-top: 8px">
              <button
                v-for="(step, index) in FLOW"
                :key="step"
                type="button"
                :class="{ 'lp-on': index <= flow }"
                :aria-pressed="index === flow"
                @click="flow = index"
              >
                {{ t(`landing.disaster.${step}`) }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="lp-notes">
        <div>
          <h3>{{ t('landing.disaster.verifyTitle') }}</h3>
          <p>{{ t('landing.disaster.verifyText') }}</p>
        </div>
        <div>
          <h3>{{ t('landing.disaster.teamTitle') }}</h3>
          <p>{{ t('landing.disaster.teamText') }}</p>
        </div>
        <div>
          <h3>{{ t('landing.disaster.drillTitle') }}</h3>
          <p>{{ t('landing.disaster.drillText') }}</p>
        </div>
      </div>
    </div>
  </section>
</template>
