<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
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
  type: ObservationType
  /** Position on the map, as fractions of its width and height. */
  x: number
  y: number
}

const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F']
const ROWS = [1, 2, 3, 4]
const FLOW = ['flowOpen', 'flowSent', 'flowArrived', 'flowMet'] as const
/** The section is a static picture (D169): status is "Yönlendirildi". */
const CURRENT_STEP = 1

const START: [ObservationType, number, number][] = [
  ['assembly', 0.2, 0.3],
  ['road', 0.52, 0.52],
  ['resource', 0.74, 0.66],
  ['rubble', 0.4, 0.6],
]

const observations: Observation[] = START.map(([type, x, y]) => ({ type, x, y }))
const newestFirst = [...observations].reverse()
const selected = newestFirst[0]!

function gridRef({ x, y }: Observation): string {
  return `${COLUMNS[Math.min(5, Math.floor(x * 6))]}${Math.min(3, Math.floor(y * 4)) + 1}`
}

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')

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
        <span v-for="(_, type) in TYPES" :key="type" class="lp-chip">
          {{ t(`landing.disaster.${type}`) }}
        </span>
      </div>

      <div class="lp-field">
        <div class="lp-map">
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
          <span
            v-for="item in observations"
            :key="item.type"
            class="lp-mk"
            :class="[TYPES[item.type].tone, { 'lp-on': item === selected }]"
            :style="{ left: `${item.x * 100}%`, top: `${item.y * 100}%` }"
            aria-hidden="true"
          >
            {{ TYPES[item.type].mark }}
          </span>
        </div>

        <div class="lp-panel">
          <div>
            <span class="lp-engr">{{ t('landing.disaster.observations') }}</span>
            <div class="lp-list">
              <div v-for="item in newestFirst" :key="item.type" class="lp-obs">
                <span class="lp-mk" :class="TYPES[item.type].tone" aria-hidden="true">{{ TYPES[item.type].mark }}</span>
                <span>
                  <b>{{ t(`landing.disaster.${item.type}`) }}</b>
                  <small>{{ t(`landing.disaster.${item.type}Note`) }}</small>
                </span>
                <span class="lp-mono">{{ gridRef(item) }}</span>
              </div>
            </div>
          </div>

          <div>
            <b style="font: 600 18px var(--lp-cond)">
              {{ t(`landing.disaster.${selected.type}`) }} ·
              {{ gridRef(selected) }}
            </b>
            <div style="margin-top: 6px; display: flex; gap: 10px; flex-wrap: wrap; align-items: center">
              <span class="lp-chip lp-on">{{ t('landing.disaster.seenToo') }}</span>
              <span class="lp-mono">{{ t('landing.disaster.verified') }}</span>
            </div>
          </div>

          <div style="border: 0">
            <span class="lp-engr">{{ t('landing.disaster.flowTitle') }}</span>
            <div class="lp-flow" style="margin-top: 8px">
              <span
                v-for="(step, index) in FLOW"
                :key="step"
                :class="{ 'lp-on': index <= CURRENT_STEP }"
                :aria-current="index === CURRENT_STEP ? 'step' : undefined"
              >
                {{ t(`landing.disaster.${step}`) }}
              </span>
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
