<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <section id="afet" class="lp-sand">
    <div class="lp-wrap">
      <h2>{{ t('landing.disaster.title') }}</h2>
    </div>
  </section>
</template>
