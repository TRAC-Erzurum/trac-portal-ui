<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useIntersectionObserver } from '@vueuse/core'

const { t } = useI18n()

const ROWS = [
  { date: '03.11.26', utc: '18:42', band: '2 m', mode: 'FM', rst: '59', status: 'confirmed' },
  { date: '05.11.26', utc: '19:05', band: '70 cm', mode: 'FM', rst: '57', status: 'netRecord' },
  { date: '08.11.26', utc: '11:20', band: '20 m', mode: 'SSB', rst: '55', status: 'pending' },
  { date: '12.11.26', utc: '06:15', band: '40 m', mode: 'CW', rst: '599', status: 'confirmed' },
  { date: '15.11.26', utc: '14:30', band: '15 m', mode: 'SSB', rst: '59', status: 'confirmed' },
]
const INITIAL_ROWS = 2
const ROW_MS = 350

const filled = ref(INITIAL_ROWS)
let timer = 0

/** The page always has five lines; the ones not filled yet are blank. */
const lines = computed(() => ROWS.map((row, i) => (i < filled.value ? row : null)))

function stop() {
  window.clearInterval(timer)
}

function fill() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    filled.value = ROWS.length
    return
  }
  timer = window.setInterval(() => {
    filled.value += 1
    if (filled.value >= ROWS.length) stop()
  }, ROW_MS)
}

/* The page fills itself the first time it is seen. */
const page = useTemplateRef<HTMLElement>('page')
const observer = useIntersectionObserver(
  page,
  (entries) => {
    if ((entries.at(-1)?.intersectionRatio ?? 0) < 0.4) return
    observer.stop()
    fill()
  },
  { threshold: 0.4 },
)

onBeforeUnmount(stop)
</script>

<template>
  <section id="logbook" class="lp-band-dark">
    <div class="lp-wrap lp-two">
      <div ref="page" class="lp-card lp-paper">
        <h3 style="border-bottom: 2px solid; padding-bottom: 6px">{{ t('landing.logbook.sampleTitle') }}</h3>
        <table style="margin-top: 12px">
          <thead>
            <tr>
              <th>{{ t('landing.logbook.date') }}</th>
              <th class="lp-opt">UTC</th>
              <th>{{ t('landing.logbook.band') }}</th>
              <th>{{ t('landing.logbook.mode') }}</th>
              <th>RST</th>
              <th>{{ t('landing.logbook.status') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in lines" :key="i">
              <td>{{ row?.date }}</td>
              <td class="lp-opt">{{ row?.utc }}</td>
              <td>{{ row?.band }}</td>
              <td>{{ row?.mode }}</td>
              <td>{{ row?.rst }}</td>
              <td>
                <template v-if="row">
                  <span v-if="row.status === 'confirmed'" class="lp-stamp">{{ t('landing.logbook.confirmed') }}</span>
                  <template v-else>{{ t(`landing.logbook.${row.status}`) }}</template>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div>
        <h2>Logbook</h2>
        <p>{{ t('landing.logbook.text1') }}</p>
        <p style="margin-top: 20px">{{ t('landing.logbook.text2') }}</p>
      </div>
    </div>
  </section>
</template>
