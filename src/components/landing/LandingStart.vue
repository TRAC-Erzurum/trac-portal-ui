<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <section id="nasil" class="lp-alu">
    <div class="lp-wrap">
      <h2>{{ t('landing.start.title') }}</h2>
      <div id="katil" class="lp-final">
        <h2>{{ t('landing.joinSection.title') }}</h2>
      </div>
    </div>
  </section>
</template>
