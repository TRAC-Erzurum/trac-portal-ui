<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <section id="top" class="lp-hero lp-alu">
    <div class="lp-wrap">
      <h1>{{ t('landing.hero.title') }}</h1>
    </div>
  </section>
</template>
