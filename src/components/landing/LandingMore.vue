<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const rows = ['operators', 'inventory', 'sso', 'phone'] as const
</script>

<template>
  <section id="diger" class="lp-band-dark">
    <div class="lp-wrap">
      <h2>{{ t('landing.more.title') }}</h2>
      <div class="lp-ports">
        <div v-for="row in rows" :key="row" class="lp-port">
          <span class="lp-lamp lp-g" aria-hidden="true" />
          <h3>{{ t(`landing.more.${row}Title`) }}</h3>
          <p>{{ t(`landing.more.${row}Text`) }}</p>
        </div>
      </div>
    </div>
  </section>
</template>
