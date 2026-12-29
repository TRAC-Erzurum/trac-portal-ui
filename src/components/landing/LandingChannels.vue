<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ChannelsMap from './ChannelsMap.vue'
import { injectLandingChannels, type LandingChannelView } from '@/composables/useLandingChannels'

const { t } = useI18n()
const { state, stations, selected, select, markInteraction } = injectLandingChannels()

const message = computed(() => {
  if (state.value === 'ready') return null
  const key = { loading: 'loading', empty: 'noChannel', error: 'error' }[state.value]
  return t(`landing.radio.${key}`)
})

const selectedId = computed(() => selected.value?.id ?? null)

function details(station: LandingChannelView): string {
  const parts = [`RX ${station.txText} · TX ${station.rxText}`]
  if (station.tone) parts.push(station.tone)
  if (station.isDmr && station.colorCode != null) parts.push(`CC ${station.colorCode}`)
  return parts.join(' · ')
}

function pick(id: string | number) {
  markInteraction()
  select(id)
}
</script>

<template>
  <section id="kanallar">
    <div class="lp-wrap">
      <h2>{{ t('landing.channels.title') }}</h2>
      <p>{{ t('landing.channels.text') }}</p>

      <svg width="0" height="0" class="lp-defs" aria-hidden="true">
        <symbol id="lp-sym-repeater" viewBox="0 0 32 32">
          <path d="M9 29 16 8l7 21M11.5 22h9M13.5 16h5M9 3a8 8 0 0 0 0 10M23 3a8 8 0 0 1 0 10" />
        </symbol>
        <symbol id="lp-sym-echolink" viewBox="0 0 32 32">
          <path d="M4 8h24v16H4zM4 8l12 9 12-9" />
        </symbol>
        <symbol id="lp-sym-aprs" viewBox="0 0 32 32">
          <path d="M16 3 29 16 16 29 3 16ZM16 11v10M11 16h10" />
        </symbol>
      </svg>

      <div class="lp-field lp-rev">
        <ul class="lp-legend">
          <li v-if="message" class="lp-leg lp-leg-message" aria-live="polite">{{ message }}</li>
          <template v-else>
            <li v-for="station in stations" :key="station.id">
              <button type="button" class="lp-leg" :aria-pressed="station.id === selectedId" @click="pick(station.id)">
                <svg class="lp-sym" aria-hidden="true"><use :href="`#lp-sym-${station.kind}`" /></svg>
                <span>
                  <b>{{ station.name }}</b>
                  <small>{{ details(station) }}</small>
                </span>
              </button>
            </li>
          </template>
        </ul>
        <ChannelsMap :stations="message ? [] : stations" :selected-id="selectedId" @pick="pick" />
      </div>

      <router-link class="lp-btn" style="margin-top: 24px" to="/communication-channels">{{ t('landing.channels.allChannels') }}</router-link>
    </div>
  </section>
</template>
