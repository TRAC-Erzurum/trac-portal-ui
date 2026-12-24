<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch, type Directive } from 'vue'
import { useI18n } from 'vue-i18n'
import { useKnob } from '@/composables/useKnob'
import { injectLandingChannels } from '@/composables/useLandingChannels'
import RadioLcd from './RadioLcd.vue'
import { scrollToSection } from './scroll'

/** The landing page transceiver: base station on desktop, handheld at 760px and below (#189, D113-D122). */
const { t } = useI18n()
const { state, channels, repeaterKeys, selectedIndex, selected, select, step, lastInteractionAt, markInteraction } =
  injectLandingChannels()

const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

const VFO_STEP = 30
const KNOB_LIMIT = 135

const rig = shallowRef<HTMLElement | null>(null)
const vfoEl = shallowRef<HTMLElement | null>(null)
const sqlEl = shallowRef<HTMLElement | null>(null)
const lightEl = shallowRef<HTMLElement | null>(null)

const vfo = useKnob(vfoEl, {
  step: VFO_STEP,
  initial: 0,
  onStep: (dir) => step(dir),
})
const rangeKnob = {
  step: VFO_STEP,
  min: -KNOB_LIMIT,
  max: KNOB_LIMIT,
  homeEnd: true,
}
const sql = useKnob(sqlEl, { ...rangeKnob, initial: -45 })
const light = useKnob(lightEl, { ...rangeKnob, initial: 75 })

const fraction = (angle: number) => (angle + KNOB_LIMIT) / (2 * KNOB_LIMIT)
const squelch = computed(() => Math.round(fraction(sql.angle.value) * 9))
const lightLevel = computed(() => Math.round(fraction(light.angle.value) * 9))
const brightness = computed(() => 0.62 + fraction(light.angle.value) * 0.5)
const vfoAngle = computed(() => (channels.value.length ? vfo.angle.value : 0))

const channel = computed(() => (state.value === 'ready' ? selected.value : null))
const position = computed(() => (channel.value ? selectedIndex.value + 1 : null))
const channelLabel = (view: { name: string; txText: string }) => `${view.name}, TX ${view.txText} MHz`
const lcdName = computed(() => {
  if (channel.value) return channel.value.name
  if (state.value === 'loading') return t('landing.radio.loading')
  return state.value === 'error' ? t('landing.radio.error') : t('landing.radio.noChannel')
})

/* S-meter: decorative, gated by the squelch level. */
const jitter = ref(0)
const level = computed(() => {
  if (!channel.value) return 0
  const signal = channel.value.meterBase + jitter.value
  return signal <= squelch.value ? 0 : signal
})

function stepKey(dir: 1 | -1) {
  if (!channels.value.length) return
  vfo.setAngle(vfo.angle.value + dir * VFO_STEP)
  step(dir)
}

/* PTT */
const held = ref(false)

function pttDown(event: PointerEvent) {
  if (event.button !== 0) return
  event.preventDefault()
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  held.value = true
}
function pttKey(event: KeyboardEvent) {
  if (event.key !== ' ' && event.key !== 'Enter') return
  event.preventDefault()
  held.value = true
}
function pttUp() {
  held.value = false
}
const pttEvents = {
  pointerdown: pttDown,
  pointerup: pttUp,
  pointercancel: pttUp,
  lostpointercapture: pttUp,
  blur: pttUp,
  keydown: pttKey,
  keyup: pttUp,
  contextmenu: (event: Event) => event.preventDefault(),
}

const preventTouch = (event: Event) => event.preventDefault()
const vNoTouch: Directive<HTMLElement> = {
  mounted(el) {
    el.addEventListener('touchstart', preventTouch, { passive: false })
    el.addEventListener('touchmove', preventTouch, { passive: false })
  },
  unmounted(el) {
    el.removeEventListener('touchstart', preventTouch)
    el.removeEventListener('touchmove', preventTouch)
  },
}

/* Idle motion (D120): VFO, squelch and light take turns. */
const FIRST_MOVE_MS = 6000
const MOVE_MS = 1400
const QUIET_MS = 15000

const announce = ref(true)
let pointerDown = false
let inView = true
let turnIndex = 0
let idleTimer: ReturnType<typeof setTimeout> | undefined
let jitterTimer: ReturnType<typeof setInterval> | undefined
/** The running VFO move: channels follow the detents its angle crosses. */
let vfoMove: { from: number; done: number } | null = null

watch(
  vfo.angle,
  (angle) => {
    if (!vfoMove) return
    const crossed = Math.trunc((angle - vfoMove.from) / VFO_STEP + Math.sign(angle - vfoMove.from) * 1e-6)
    if (crossed === vfoMove.done) return
    step(crossed - vfoMove.done)
    vfoMove.done = crossed
  },
  { flush: 'sync' },
)

function stopMove() {
  vfoMove = null
  vfo.cancelAnimation()
  sql.cancelAnimation()
  light.cancelAnimation()
}

function quiet() {
  stopMove()
  announce.value = true
}

function interact() {
  quiet()
  markInteraction()
}
// Other sections mark their interactions too.
watch(lastInteractionAt, quiet)

function moveRange(knob: typeof sql, low: number, high: number) {
  let to = low + Math.random() * (high - low)
  if (Math.abs(to - knob.angle.value) < 50) to = knob.angle.value > (low + high) / 2 ? low + 20 : high - 20
  knob.animateTo(to, MOVE_MS)
}

function idleMove() {
  const paused =
    pointerDown || held.value || !inView || document.hidden || Date.now() - lastInteractionAt.value < QUIET_MS
  if (!paused) {
    announce.value = false
    const which = turnIndex++ % 3
    if (which === 1) moveRange(sql, -KNOB_LIMIT, 27)
    else if (which === 2) moveRange(light, -27, KNOB_LIMIT)
    else if (channels.value.length) {
      const steps = (1 + Math.floor(Math.random() * 3)) * (Math.random() < 0.5 ? -1 : 1)
      vfoMove = { from: vfo.angle.value, done: 0 }
      vfo.animateTo(vfoMove.from + steps * VFO_STEP, MOVE_MS, () => (vfoMove = null))
    }
  }
  idleTimer = setTimeout(idleMove, 6000 + Math.random() * 4000)
}

function onPointerDown() {
  pointerDown = true
  interact()
}
function onPointerMove() {
  if (pointerDown) interact()
}
function onPointerEnd() {
  if (!pointerDown) return
  pointerDown = false
  interact()
}
function onVisibility() {
  if (document.hidden) stopMove()
}

let observer: IntersectionObserver | undefined
const listeners = new AbortController()

onMounted(() => {
  const { signal } = listeners
  window.addEventListener('pointerup', onPointerEnd, { signal })
  window.addEventListener('pointercancel', onPointerEnd, { signal })
  if (still) return
  document.addEventListener('visibilitychange', onVisibility, { signal })
  observer = new IntersectionObserver((entries) => {
    inView = entries[entries.length - 1]!.isIntersecting
    if (!inView) stopMove()
  })
  observer.observe(rig.value!)
  idleTimer = setTimeout(idleMove, FIRST_MOVE_MS)
  jitterTimer = setInterval(() => (jitter.value = Math.round(Math.random() * 2 - 1)), 600)
})

onBeforeUnmount(() => {
  listeners.abort()
  observer?.disconnect()
  clearTimeout(idleTimer)
  clearInterval(jitterTimer)
  stopMove()
})

const sectionKeys = computed(() => [
  { id: 'harita', label: 'QTH' },
  { id: 'cevrim', label: t('landing.nav.nets') },
  { id: 'logbook', label: 'Logbook' },
  { id: 'odul', label: t('landing.nav.awards') },
  { id: 'afet', label: t('landing.nav.disaster') },
  { id: 'kanallar', label: t('landing.nav.channels') },
  { id: 'diger', label: t('landing.nav.other') },
  { id: 'katil', label: t('landing.join') },
])
</script>

<template>
  <div
    ref="rig"
    class="lp-rig"
    @pointerdown.capture="onPointerDown"
    @pointermove.capture="onPointerMove"
    @wheel.capture.passive="interact"
    @keydown.capture="interact"
    @keyup.capture="interact"
    @click.capture="interact"
  >
    <i class="lp-screw" style="left: 9px; top: 9px" />
    <i class="lp-screw" style="right: 9px; top: 9px" />
    <i class="lp-screw" style="left: 9px; bottom: 9px" />
    <i class="lp-screw" style="right: 9px; bottom: 9px" />
    <i class="lp-antenna" />
    <button
      v-no-touch
      type="button"
      class="lp-side lp-pttbtn"
      :aria-label="t('landing.radio.pttName')"
      v-on="pttEvents"
    >
      PTT
    </button>
    <div class="lp-col">
      <div class="lp-txrow">
        <span class="lp-lamp" :class="{ 'lp-on': held }" />
        <span class="lp-engr">TX</span>
        <span class="lp-lamp lp-g" :style="{ opacity: level ? 1 : 0.25 }" />
        <span class="lp-engr">BUSY</span>
      </div>
      <div class="lp-ctl">
        <div
          ref="sqlEl"
          class="lp-knob"
          tabindex="0"
          role="slider"
          :aria-label="t('landing.radio.squelch')"
          aria-valuemin="0"
          aria-valuemax="9"
          :aria-valuenow="squelch"
          :style="{ '--lp-a': `${sql.angle.value}deg` }"
        >
          <i class="lp-cap" />
        </div>
        <span class="lp-engr">{{ t('landing.radio.sqlShort') }}</span>
      </div>
      <div class="lp-ctl">
        <div
          ref="lightEl"
          class="lp-knob"
          tabindex="0"
          role="slider"
          :aria-label="t('landing.radio.lightName')"
          aria-valuemin="0"
          aria-valuemax="9"
          :aria-valuenow="lightLevel"
          :style="{ '--lp-a': `${light.angle.value}deg` }"
        >
          <i class="lp-cap" />
        </div>
        <span class="lp-engr">{{ t('landing.radio.light') }}</span>
      </div>
    </div>
    <div class="lp-grille" />
    <RadioLcd
      :channel="channel"
      :position="position"
      :name="lcdName"
      :held="held"
      :squelch="squelch"
      :level="level"
      :brightness="brightness"
      :announce="announce"
    />
    <div class="lp-vfobox">
      <div
        ref="vfoEl"
        class="lp-knob lp-big"
        tabindex="0"
        role="slider"
        :aria-label="t('landing.radio.vfoName')"
        :aria-disabled="channels.length ? undefined : true"
        :aria-valuemin="channels.length ? 1 : 0"
        :aria-valuemax="channels.length"
        :aria-valuenow="position ?? 0"
        :aria-valuetext="channel ? channelLabel(channel) : undefined"
        :style="{ '--lp-a': `${vfoAngle}deg` }"
      >
        <i class="lp-cap" />
      </div>
      <span class="lp-engr">VFO</span>
    </div>
    <div class="lp-keys">
      <div class="lp-step">
        <button type="button" class="lp-btn" :aria-label="t('landing.radio.prev')" @click="stepKey(-1)">▼</button>
        <button type="button" class="lp-btn" :aria-label="t('landing.radio.next')" @click="stepKey(1)">▲</button>
      </div>
      <button
        v-no-touch
        type="button"
        class="lp-btn lp-pttbtn lp-deskptt"
        :aria-label="t('landing.radio.pttName')"
        v-on="pttEvents"
      >
        PTT
      </button>
    </div>
    <nav class="lp-fkeys" :aria-label="t('landing.nav.sections')">
      <a v-for="key in sectionKeys" :key="key.id" :href="`#${key.id}`" @click="scrollToSection(key.id, $event)">
        {{ key.label }}
      </a>
    </nav>
    <div class="lp-mems" role="group" :aria-label="t('landing.radio.repeaters')">
      <template v-for="(key, slot) in repeaterKeys" :key="slot">
        <button
          v-if="key"
          type="button"
          class="lp-mem"
          :aria-label="channelLabel(key)"
          :aria-pressed="key.id === channel?.id"
          @click="select(key.id)"
        >
          <b>{{ key.txText }}</b>
          <span>{{ key.place }}</span>
        </button>
        <button v-else type="button" class="lp-mem" disabled :aria-label="t('landing.radio.emptyKey')" />
      </template>
    </div>
  </div>
</template>
