<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { LandingChannelView } from '@/composables/useLandingChannels'
import { formatFrequency } from '@/lib/formatters'
import RadioSevenSeg from './RadioSevenSeg.vue'

/** LCD of the landing page radio (root issue #189, D115, D117, D121). */
const props = defineProps<{
  channel: LandingChannelView | null
  /** 1-based position of the channel, `null` without one. */
  position: number | null
  /** Channel name, or the loading/empty/error message. */
  name: string
  held: boolean
  squelch: number
  /** Lit S-meter bars. */
  level: number
  brightness: number
  /** Off while the radio moves on its own. */
  announce: boolean
}>()

const COUNT_MS = 300
const BARS = 24
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

const target = () => (props.held ? props.channel?.rx : props.channel?.tx) ?? null
const shown = ref<number | null>(target())
let frame = 0

function count(to: number | null) {
  cancelAnimationFrame(frame)
  const from = shown.value
  if (still || from === null || to === null || from === to) {
    shown.value = to
    return
  }
  const start = performance.now()
  const tick = (now: number) => {
    const progress = Math.min(1, Math.max(0, (now - start) / COUNT_MS))
    // 3 decimals keep the digit count steady while counting.
    shown.value = progress < 1 ? Math.round((from + (to - from) * progress) * 1000) / 1000 : to
    if (progress < 1) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
}

watch(
  () => props.channel?.id,
  () => count(target()),
)
// PTT switches between TX and RX at once, without counting.
watch(
  () => props.held,
  () => {
    cancelAnimationFrame(frame)
    shown.value = target()
  },
)
onBeforeUnmount(() => cancelAnimationFrame(frame))

const frequency = computed(() => formatFrequency(shown.value) ?? '---.---')
const annunciators = computed(() => {
  const lit = props.channel?.annunciators
  return [
    { text: 'MEM', on: !!lit?.mem },
    { text: 'FM', on: !!lit?.fm },
    { text: 'DMR', on: !!lit?.dmr },
    { text: '−', on: !!lit?.shift },
    { text: 'T', on: !!lit?.tone },
  ]
})
</script>

<template>
  <div class="lp-screenbox">
    <div class="lp-lcd" :class="{ 'lp-tx': held }" :style="{ '--lp-dim': brightness.toFixed(3) }">
      <div class="lp-row">
        <span class="lp-ann">
          <i v-for="item in annunciators" :key="item.text" :class="{ 'lp-on': item.on }">{{ item.text }}</i>
        </span>
        <span>SQL {{ squelch }} · M{{ position ?? '-' }}</span>
      </div>
      <div class="lp-freq">
        <span><RadioSevenSeg :value="frequency" /></span>
        <small>{{ held ? 'RX' : 'TX' }}<br />MHz</small>
      </div>
      <div :aria-live="announce ? 'polite' : 'off'">
        <div class="lp-name">
          <span :lang="channel?.typeLatin ? 'en' : undefined">{{ channel?.typeName ?? name }}</span>
          <template v-if="channel?.place"> · {{ channel.place }}</template>
        </div>
        <dl class="lp-chf">
          <div v-for="pair in channel?.pairs.slice(0, 4)" :key="pair.label">
            <dt :lang="pair.latin ? 'en' : undefined">{{ pair.label }}</dt>
            <dd>
              <template v-for="(part, index) in pair.value.split(',')" :key="index">
                <template v-if="index">,<wbr /></template>{{ part }}
              </template>
            </dd>
          </div>
        </dl>
      </div>
      <div>
        <div class="lp-sbar" aria-hidden="true">
          <i
            v-for="bar in BARS"
            :key="bar"
            :class="{ 'lp-on': bar <= level }"
            :style="{ height: `${35 + (bar - 1) * 2.8}%` }"
          />
        </div>
        <div class="lp-row"><span>S 1 · 3 · 5 · 7 · 9</span><span>+20 · +40 dB</span></div>
      </div>
    </div>
  </div>
</template>
