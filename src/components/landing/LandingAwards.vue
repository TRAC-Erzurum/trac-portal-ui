<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useKnob } from '@/composables/useKnob'
import AwardsCertificate from './AwardsCertificate.vue'

const { t } = useI18n()

const PERIODS = ['once', 'weekly', 'monthly', 'yearly'] as const
const STEP = 45
/** Knob angle of the first period. */
const FIRST_ANGLE = -60

const period = ref(1)
const periodText = computed(() => t(`landing.awards.${PERIODS[period.value]}Text`))

const knob = useTemplateRef<HTMLElement>('knob')
const { angle, setAngle } = useKnob(knob, {
  step: STEP,
  initial: FIRST_ANGLE + STEP,
  onStep: (dir) => (period.value = (period.value + dir + PERIODS.length) % PERIODS.length),
})

function select(index: number) {
  period.value = index
  setAngle(FIRST_ANGLE + index * STEP)
}
</script>

<template>
  <section id="odul" class="lp-alu">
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
