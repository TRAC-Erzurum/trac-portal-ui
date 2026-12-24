<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <section id="odul" class="lp-alu">
    <div class="lp-wrap">
      <h2>{{ t('landing.awards.title') }}</h2>
    </div>
  </section>
</template>
