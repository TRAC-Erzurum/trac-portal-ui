<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const LABELS = ['1', '3', '5', '7', '9', '+20', '+40']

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
    color: i > 8 ? 'var(--lp-red)' : 'var(--lp-ink)',
    label: i % 2 === 0 ? LABELS[i / 2] : null,
    labelX: 160 + 96 * sin,
    labelY: 154 - 96 * cos,
  }
})

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const root = ref<HTMLElement | null>(null)
const angle = ref(reducedMotion ? 10 : -46)

function followScroll() {
  if (!root.value) return
  const p = Math.max(0, Math.min(1, 1 - root.value.getBoundingClientRect().top / window.innerHeight))
  angle.value = -46 + p * 88
}

onMounted(() => {
  if (reducedMotion) return
  followScroll()
  window.addEventListener('scroll', followScroll, { passive: true })
})

onUnmounted(() => window.removeEventListener('scroll', followScroll))
</script>

<template>
  <div ref="root" class="lp-meter" aria-hidden="true">
    <svg viewBox="0 0 320 100">
      <template v-for="(tick, i) in ticks" :key="i">
        <line :x1="tick.x1" :y1="tick.y1" :x2="tick.x2" :y2="tick.y2" :style="{ stroke: tick.color }" stroke-width="2" />
        <text
          v-if="tick.label"
          :x="tick.labelX"
          :y="tick.labelY"
          text-anchor="middle"
          font-size="12"
          font-weight="600"
          :style="{ fill: tick.color }"
        >
          {{ tick.label }}
        </text>
      </template>
      <text x="160" y="88" text-anchor="middle" font-size="12" letter-spacing="3">{{ t('landing.meter') }}</text>
      <g class="lp-needle" :style="{ transform: `rotate(${angle}deg)` }">
        <line x1="160" y1="150" x2="160" y2="30" style="stroke: var(--lp-red)" stroke-width="2.5" />
      </g>
    </svg>
  </div>
</template>
