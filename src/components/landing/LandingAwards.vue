<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDocumentVisibility, useIntersectionObserver } from '@vueuse/core'
import { useKnob } from '@/composables/useKnob'
import AwardsCertificate from './AwardsCertificate.vue'

const { t } = useI18n()

const PERIODS = ['once', 'weekly', 'monthly', 'yearly'] as const
const STEP = 45
/** Knob angle of the first period. */
const FIRST_ANGLE = -60
const AUTO_MS = 2500
const HOLD_MS = 8000

const period = ref(1)
const periodText = computed(() => t(`landing.awards.${PERIODS[period.value]}Text`))

const knob = useTemplateRef<HTMLElement>('knob')
const { angle, dragging, setAngle, animateTo } = useKnob(knob, {
  step: STEP,
  initial: FIRST_ANGLE + STEP,
  onStep: (dir) => (period.value = (period.value + dir + PERIODS.length) % PERIODS.length),
  onInteract: hold,
})

function select(index: number) {
  hold()
  period.value = index
  setAngle(FIRST_ANGLE + index * STEP)
}

/* The period turns by itself while the section is on screen. */
const section = useTemplateRef<HTMLElement>('section')
const inView = ref(false)
const visibility = useDocumentVisibility()
let timer = 0
let heldUntil = 0

const running = () =>
  inView.value &&
  visibility.value === 'visible' &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches

function schedule() {
  window.clearTimeout(timer)
  if (!running()) return
  const held = heldUntil - Date.now()
  timer = window.setTimeout(advance, held > 0 ? held : AUTO_MS)
}

function advance() {
  if (!dragging.value) {
    period.value = (period.value + 1) % PERIODS.length
    animateTo(FIRST_ANGLE + period.value * STEP, 300)
  }
  schedule()
}

/** Any interaction pauses the automatic turn. */
function hold() {
  heldUntil = Date.now() + HOLD_MS
  schedule()
}

useIntersectionObserver(
  section,
  (entries) => (inView.value = (entries.at(-1)?.intersectionRatio ?? 0) >= 0.25),
  { threshold: 0.25 },
)
watch([inView, visibility], schedule)
watch(dragging, (value) => {
  if (!value) hold()
})
onBeforeUnmount(() => window.clearTimeout(timer))
</script>

<template>
  <section id="odul" ref="section" class="lp-alu">
    <div class="lp-wrap lp-two">
      <AwardsCertificate :award="periodText" />
      <div>
        <h2>{{ t('landing.awards.title') }}</h2>
        <p>{{ t('landing.awards.text1') }}</p>
        <div class="lp-dial">
          <div
            ref="knob"
            class="lp-knob"
            :style="{ '--lp-s': '104px', '--lp-a': `${angle}deg` }"
            tabindex="0"
            role="slider"
            :aria-label="t('landing.awards.periodName')"
            aria-valuemin="0"
            :aria-valuemax="PERIODS.length - 1"
            :aria-valuenow="period"
            :aria-valuetext="periodText"
          >
            <i class="lp-cap"></i>
          </div>
          <div class="lp-pos" role="group" :aria-label="t('landing.awards.periodGroup')">
            <button
              v-for="(key, i) in PERIODS"
              :key="key"
              type="button"
              class="lp-engr"
              :aria-pressed="period === i"
              @click="select(i)"
            >
              <i></i>{{ t(`landing.awards.${key}`) }}
            </button>
          </div>
        </div>
        <p style="margin-top: 20px; font-size: 14px">{{ t('landing.awards.text2') }}</p>
      </div>
    </div>
  </section>
</template>
