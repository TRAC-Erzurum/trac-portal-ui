<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const props = withDefaults(defineProps<{ variant?: '2m' | '70cm' }>(), { variant: '2m' })

/** Dial scales in MHz; shown untranslated (D168). */
const SCALES = {
  '2m': ['144', '144.5', '145', '145.5', '146'],
  '70cm': ['430', '432.5', '435', '437.5', '440'],
}

const ticks = Array.from({ length: 13 }, (_, i) => {
  const a = ((-50 + (i * 100) / 12) * Math.PI) / 180
  const r = i % 2 ? 116 : 110
  const sin = Math.sin(a)
  const cos = Math.cos(a)
  return {
    x1: 160 + r * sin,
    y1: 150 - r * cos,
    x2: 160 + 124 * sin,
    y2: 150 - 124 * cos,
    color: i > 9 ? 'var(--lp-red)' : 'var(--lp-ink)',
    labelIndex: i % 3 === 0 ? i / 3 : null,
    labelX: 160 + 96 * sin,
    labelY: 154 - 96 * cos,
  }
})

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const root = ref<HTMLElement | null>(null)
const angle = ref(reducedMotion ? 10 : -46)
const jitter = ref(0)
let scrolledAt = 0
let timer: number | undefined

function followScroll() {
  if (!root.value) return
  const p = Math.max(0, Math.min(1, 1 - root.value.getBoundingClientRect().top / window.innerHeight))
  angle.value = -46 + p * 88
}

function onScroll() {
  scrolledAt = Date.now()
  jitter.value = 0
  followScroll()
}

/** Idle noise on the needle: ±1.5° every 120–200ms while the page is still. */
function shake() {
  if (Date.now() - scrolledAt > 200) jitter.value = Math.random() * 3 - 1.5
  timer = window.setTimeout(shake, 120 + Math.random() * 80)
}

onMounted(() => {
  if (reducedMotion) return
  followScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
  shake()
})

onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
  window.clearTimeout(timer)
})
</script>

<template>
  <div ref="root" class="lp-meter" aria-hidden="true">
    <svg viewBox="0 0 320 100">
      <template v-for="(tick, i) in ticks" :key="i">
        <line :x1="tick.x1" :y1="tick.y1" :x2="tick.x2" :y2="tick.y2" :style="{ stroke: tick.color }" stroke-width="2" />
        <text
          v-if="tick.labelIndex !== null"
          :x="tick.labelX"
          :y="tick.labelY"
          text-anchor="middle"
          font-size="12"
          font-weight="600"
          :style="{ fill: tick.color }"
        >
          {{ SCALES[props.variant][tick.labelIndex] }}
        </text>
      </template>
      <text x="160" y="88" text-anchor="middle" font-size="12" letter-spacing="3">MHz</text>
      <g class="lp-needle" :style="{ transform: `rotate(${angle + jitter}deg)` }">
        <line x1="160" y1="150" x2="160" y2="30" style="stroke: var(--lp-red)" stroke-width="2.5" />
      </g>
    </svg>
  </div>
</template>
