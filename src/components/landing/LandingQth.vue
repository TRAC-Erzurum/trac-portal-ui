<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <section id="harita" class="lp-sand">
    <div class="lp-wrap">
      <h2>{{ t('landing.qth.title') }}</h2>
    </div>
  </section>
</template>
