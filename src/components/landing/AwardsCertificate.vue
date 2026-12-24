<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useResizeObserver } from '@vueuse/core'

defineProps<{
  /** What the certificate is awarded for. */
  award: string
}>()

const { t } = useI18n()

/* Guilloche border: redrawn whenever the paper changes size. */
const border = useTemplateRef<SVGSVGElement>('border')
const size = ref({ w: 0, h: 0 })

useResizeObserver(border, ([entry]) => {
  if (!entry) return
  size.value = { w: entry.contentRect.width, h: entry.contentRect.height }
})

/** Six phase-shifted waves running around the four edges. */
const waves = computed(() => {
  const { w, h } = size.value
  const margin = 9
  const amplitude = 7
  type Point = [number, number]
  const edges: [number, (along: number, off: number) => Point][] = [
    [w - 28, (along, off) => [14 + along, margin + off]],
    [h - 28, (along, off) => [w - margin - off, 14 + along]],
    [w - 28, (along, off) => [w - 14 - along, h - margin - off]],
    [h - 28, (along, off) => [margin + off, h - 14 - along]],
  ]
  return Array.from({ length: 6 }, (_, k) => {
    const phase = (k * Math.PI) / 3
    return edges
      .map(([length, place]) => {
        const periods = Math.round(length / 26)
        const points: string[] = []
        for (let along = 0; along <= length; along += 2) {
          const off = amplitude * Math.sin((along / length) * periods * 2 * Math.PI + phase)
          points.push(
            place(along, off)
              .map((n) => n.toFixed(1))
              .join(' '),
          )
        }
        return `M${points.join('L')}`
      })
      .join('')
  })
})

const corners = computed(() => {
  const { w, h } = size.value
  return [
    [9, 9],
    [w - 9, 9],
    [9, h - 9],
    [w - 9, h - 9],
  ] as const
})

/* Rosette of the seal: 72 points alternating between two radii. */
const rosette =
  Array.from({ length: 72 }, (_, i) => {
    const angle = (i * Math.PI) / 36
    const radius = i % 2 ? 36 : 41
    const x = (50 + radius * Math.cos(angle)).toFixed(1)
    const y = (50 + radius * Math.sin(angle)).toFixed(1)
    return `${i ? 'L' : 'M'}${x} ${y}`
  }).join('') + 'Z'
</script>

<template>
  <div class="lp-cert">
    <svg ref="border" class="lp-guil" preserveAspectRatio="none" :viewBox="`0 0 ${size.w} ${size.h}`" aria-hidden="true">
      <template v-if="size.w > 36 && size.h > 36">
        <path
          v-for="(d, k) in waves"
          :key="k"
          :d="d"
          :style="{ stroke: k % 2 ? 'var(--lp-forest)' : 'var(--lp-contour)' }"
          stroke-width=".7"
        />
        <rect x=".5" y=".5" :width="size.w - 1" :height="size.h - 1" style="stroke: var(--lp-forest)" />
        <rect
          x="18"
          y="18"
          :width="size.w - 36"
          :height="size.h - 36"
          style="stroke: var(--lp-forest)"
          stroke-width="1.5"
        />
        <template v-for="([x, y], c) in corners" :key="c">
          <ellipse
            v-for="i in 12"
            :key="i"
            :cx="x"
            :cy="y"
            rx="8"
            ry="3"
            :transform="`rotate(${(i - 1) * 15} ${x} ${y})`"
            style="stroke: var(--lp-forest)"
            stroke-width=".6"
          />
        </template>
      </template>
    </svg>
    <div class="lp-cin">
      <img src="/logo-s.svg" alt="" />
      <div class="lp-org">{{ t('landing.awards.org') }}</div>
      <div class="lp-t">{{ t('landing.awards.certificate') }}</div>
      <div class="lp-pre">{{ t('landing.awards.dear') }}</div>
      <div class="lp-nm"></div>
      <div class="lp-award" aria-live="polite">{{ award }}</div>
      <p>{{ t('landing.awards.body') }}</p>
      <div class="lp-sig">
        <span>{{ t('landing.awards.date') }}</span>
        <svg class="lp-seal" viewBox="0 0 100 130" aria-hidden="true">
          <path d="M36 76 26 126l14-9 9 12 7-48ZM64 76l10 50-14-9-9 12-7-48Z" style="fill: var(--lp-red)" />
          <path :d="rosette" style="fill: var(--lp-contour)" />
          <circle cx="50" cy="50" r="30" style="fill: none; stroke: var(--lp-paper)" stroke-width="1.5" />
          <circle cx="50" cy="50" r="27" style="fill: none; stroke: var(--lp-ink)" stroke-width=".7" opacity=".5" />
          <text
            x="50"
            y="49"
            text-anchor="middle"
            style="fill: var(--lp-ink); font-family: var(--lp-cond)"
            font-weight="700"
            font-size="17"
          >
            TRAC
          </text>
          <text
            x="50"
            y="62"
            text-anchor="middle"
            style="fill: var(--lp-ink); font-family: var(--lp-cond)"
            font-weight="600"
            font-size="9"
          >
            TÜRKİYE
          </text>
        </svg>
        <span>{{ t('landing.awards.president') }}</span>
      </div>
    </div>
  </div>
</template>
