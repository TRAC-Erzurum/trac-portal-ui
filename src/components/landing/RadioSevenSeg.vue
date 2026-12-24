<script setup lang="ts">
import { computed } from 'vue'

/** Seven-segment frequency display (root issue #189, D115). `-` lights only the middle segment. */
const props = defineProps<{ value: string }>()

const DIGITS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg']
const SEGMENTS: Record<string, string> = {
  a: '8,0 44,0 38,9 14,9',
  b: '46,2 46,45 41,49 37,44 37,11',
  c: '46,51 46,94 37,85 37,56 41,51',
  d: '8,96 14,87 38,87 44,96',
  e: '6,51 11,51 15,56 15,85 6,94',
  f: '6,2 15,11 15,44 11,49 6,45',
  g: '9,48 15,43.5 37,43.5 43,48 37,52.5 15,52.5',
}

const display = computed(() => {
  let x = 0
  const dots: number[] = []
  const digits: { x: number; lit: string }[] = []
  for (const char of props.value) {
    if (char === '.') {
      dots.push(x)
      x += 16
      continue
    }
    digits.push({
      x: x - 4,
      lit: char === '-' ? 'g' : (DIGITS[Number(char)] ?? ''),
    })
    x += 52
  }
  return { dots, digits, width: x + 12 }
})
</script>

<template>
  <svg :viewBox="`-6 0 ${display.width} 96`" fill="currentColor" role="img" :aria-label="value" style="display: block">
    <rect v-for="x in display.dots" :key="`dot-${x}`" :x="x" y="86" width="10" height="10" />
    <g v-for="digit in display.digits" :key="digit.x" :transform="`translate(${digit.x} 0)`">
      <polygon
        v-for="(points, segment) in SEGMENTS"
        :key="segment"
        :points="points"
        :opacity="digit.lit.includes(segment) ? 1 : 0.08"
      />
    </g>
  </svg>
</template>
