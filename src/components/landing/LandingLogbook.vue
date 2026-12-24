<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const ROWS = [
  { band: '2 m', mode: 'FM', status: 'confirmed' },
  { band: '70 cm', mode: 'FM', status: 'netRecord' },
  { band: '20 m', mode: 'SSB', status: 'pending' },
  { band: '40 m', mode: 'CW', status: 'confirmed' },
  { band: '15 m', mode: 'SSB', status: 'confirmed' },
]
const INITIAL_ROWS = 2
const ROW_MS = 350

const filled = ref(INITIAL_ROWS)
const importing = ref(false)
let timer = 0

/** The page always has five lines; the ones not imported yet are blank. */
const lines = computed(() => ROWS.map((row, i) => (i < filled.value ? row : null)))

function stop() {
  window.clearInterval(timer)
  importing.value = false
}

function importAdif() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    filled.value = ROWS.length
    return
  }
  filled.value = INITIAL_ROWS
  importing.value = true
  timer = window.setInterval(() => {
    filled.value += 1
    if (filled.value >= ROWS.length) stop()
  }, ROW_MS)
}

onBeforeUnmount(stop)
</script>

<template>
  <section id="logbook" class="lp-band-dark">
    <div class="lp-wrap lp-two">
      <div class="lp-card lp-paper">
        <h3 style="border-bottom: 2px solid; padding-bottom: 6px">Logbook</h3>
        <table style="margin-top: 12px">
          <thead>
            <tr>
              <th>{{ t('landing.logbook.date') }}</th>
              <th class="lp-opt">UTC</th>
              <th>{{ t('landing.logbook.band') }}</th>
              <th>{{ t('landing.logbook.mode') }}</th>
              <th>RS</th>
              <th>{{ t('landing.logbook.status') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in lines" :key="i">
              <td><i v-if="row" class="lp-ph"></i></td>
              <td class="lp-opt"><i v-if="row" class="lp-ph"></i></td>
              <td>{{ row?.band }}</td>
              <td>{{ row?.mode }}</td>
              <td><i v-if="row" class="lp-ph"></i></td>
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
        <div class="lp-cta">
          <button type="button" class="lp-btn lp-light" :disabled="importing" @click="importAdif">
            {{ t('landing.logbook.import') }}
          </button>
        </div>
        <p style="margin-top: 20px">{{ t('landing.logbook.text2') }}</p>
      </div>
    </div>
  </section>
</template>
