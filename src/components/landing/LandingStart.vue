<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const steps = [1, 2, 3] as const
</script>

<template>
  <section id="nasil" class="lp-alu">
    <div class="lp-wrap">
      <div class="lp-card lp-manual">
        <div class="lp-in">
          <span class="lp-engr">{{ t('landing.start.eyebrow') }}</span>
          <h2>{{ t('landing.start.title') }}</h2>
          <ol>
            <li v-for="step in steps" :key="step">
              <h3>{{ t(`landing.start.step${step}`) }}</h3>
              <p>{{ t(`landing.start.step${step}Text`) }}</p>
            </li>
          </ol>
        </div>
      </div>
      <div id="katil" class="lp-final">
        <h2>{{ t('landing.joinSection.title') }}</h2>
        <p>{{ t('landing.joinSection.text') }}</p>
        <div class="lp-cta">
          <router-link class="lp-btn" to="/register">
            <span class="lp-lamp lp-on" aria-hidden="true" />{{ t('landing.join') }}
          </router-link>
        </div>
        <router-link class="lp-btn lp-light" to="/login">{{ t('landing.joinSection.login') }}</router-link>
      </div>
    </div>
  </section>
</template>
