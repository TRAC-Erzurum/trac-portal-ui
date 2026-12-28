<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <!-- New tab: the map keeps its view. Stops events so the map and clickable wrappers ignore them. -->
  <a
    href="/licenses"
    target="_blank"
    rel="noopener"
    :aria-label="t('licenses.title')"
    :title="t('licenses.title')"
    @click.stop
    @keydown.stop
  >
    <span aria-hidden="true">i</span>
  </a>
</template>
