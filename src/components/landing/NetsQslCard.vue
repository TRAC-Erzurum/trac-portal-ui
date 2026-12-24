<script setup lang="ts">
import { useI18n } from 'vue-i18n'

defineProps<{
  /** Date, UTC, MHz, Mode and RST; an empty string is a cell not written yet. */
  values: string[]
  stamped: boolean
}>()

const { t } = useI18n()

const FIELDS = ['Date', 'UTC', 'MHz', 'Mode', 'RST']
</script>

<template>
  <div class="lp-qslset" role="group" :aria-label="t('landing.qsl.label')">
    <div class="lp-qfront">
      <svg viewBox="0 0 560 356" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="560" height="356" style="fill: var(--lp-sand)" />
        <circle cx="432" cy="120" r="46" style="fill: var(--lp-red)" opacity=".85" />
        <path
          d="M0 250 70 176l38 32 74-96 66 82 40-36 92 100 62-58 118 92v64H0Z"
          style="fill: var(--lp-forest)"
          opacity=".55"
        />
        <path d="M182 112l-24 31 14-5 10 9 12-13 14 6Z" style="fill: var(--lp-paper)" />
        <path d="M0 296 96 224l70 52 96-70 104 88 80-40 114 62v40H0Z" style="fill: var(--lp-forest)" />
        <g style="stroke: var(--lp-ink); fill: none" stroke-width="3">
          <path d="M470 318 492 168l22 150M476 280h32M482 240h20M470 184h44M476 168h32M492 168v-24" />
        </g>
        <rect y="312" width="560" height="44" style="fill: var(--lp-ink)" />
      </svg>
      <div class="lp-qf-top">
        <b>TÜRKİYE</b>
        <span>{{ t('landing.qsl.country') }}</span>
      </div>
      <div class="lp-qf-call">
        <span></span>
        <small>{{ t('landing.qsl.callsignBox') }}</small>
      </div>
      <div class="lp-qf-foot">
        <span>{{ t('landing.qsl.branch') }}</span>
        <span>VHF · UHF</span>
      </div>
    </div>
    <div class="lp-qback">
      <div class="lp-qb-head">
        <img src="/logo-s.svg" alt="" />
        <div>
          <b>QSL</b>
          <small>{{ t('landing.qsl.qth') }}</small>
        </div>
        <svg class="lp-qb-stamp" viewBox="0 0 120 80" aria-hidden="true">
          <g transform="translate(62 4)">
            <rect
              width="54"
              height="68"
              style="fill: var(--lp-paper); stroke: var(--lp-contour)"
              stroke-width="5"
              stroke-dasharray="0 7"
              stroke-linecap="round"
            />
            <rect x="5" y="5" width="44" height="58" style="fill: var(--lp-red)" />
            <path d="M14 52 27 20l13 32M19 42h16" style="stroke: var(--lp-paper); fill: none" stroke-width="2" />
          </g>
          <g style="stroke: var(--lp-ink); fill: none" opacity=".6" stroke-width="1.3">
            <circle cx="46" cy="40" r="27" />
            <circle cx="46" cy="40" r="19" />
            <path d="M62 30q9-6 18 0t18 0 18 0M62 40q9-6 18 0t18 0 18 0M62 50q9-6 18 0t18 0 18 0" />
          </g>
        </svg>
      </div>
      <div class="lp-qb-to">To Radio <i></i></div>
      <div class="lp-fields" aria-live="polite">
        <div v-for="(field, i) in FIELDS" :key="field">
          <span>{{ field }}</span>
          <b>{{ values[i] }}</b>
        </div>
      </div>
      <div class="lp-fields lp-blank" aria-hidden="true">
        <div v-for="field in FIELDS" :key="field"><b></b></div>
      </div>
      <div class="lp-qb-foot">
        <span class="lp-box">PSE QSL</span>
        <span class="lp-box" :class="{ 'lp-on': stamped }">TNX QSL</span>
        <span class="lp-ink" :class="{ 'lp-on': stamped }" :aria-hidden="!stamped">{{ t('landing.qsl.stamp') }}</span>
      </div>
      <div class="lp-qb-sign">
        <span>73, Op.</span>
        <span>{{ t('landing.qsl.signature') }}</span>
      </div>
    </div>
  </div>
</template>
