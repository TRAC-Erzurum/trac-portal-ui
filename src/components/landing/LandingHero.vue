<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import RadioRig from './RadioRig.vue'

const { t } = useI18n()
</script>

<template>
  <section id="top" class="lp-hero lp-alu">
    <div class="lp-wrap">
      <div class="lp-head">
        <div>
          <h1>{{ t('landing.hero.title') }}</h1>
          <div class="lp-cta">
            <router-link class="lp-btn" to="/register">
              <span class="lp-lamp lp-on" aria-hidden="true" />{{ t('landing.join') }}
            </router-link>
          </div>
        </div>
        <p>{{ t('landing.hero.lead') }}</p>
      </div>
      <RadioRig />
    </div>
  </section>
</template>
