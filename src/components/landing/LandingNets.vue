<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <section id="cevrim" class="lp-alu">
    <div class="lp-wrap">
      <h2>{{ t('landing.nets.title') }}</h2>
    </div>
  </section>
</template>
