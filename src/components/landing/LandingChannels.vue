<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <section id="kanallar">
    <div class="lp-wrap">
      <h2>{{ t('landing.channels.title') }}</h2>
    </div>
  </section>
</template>
