<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <section id="diger" class="lp-band-dark">
    <div class="lp-wrap">
      <h2>{{ t('landing.more.title') }}</h2>
    </div>
  </section>
</template>
