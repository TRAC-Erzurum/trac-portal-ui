<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { scrollToSection } from './scroll'

const { t } = useI18n()

const links = [
  { id: 'harita', label: () => 'QTH' },
  { id: 'cevrim', label: () => t('landing.nav.nets') },
  { id: 'logbook', label: () => 'Logbook' },
  { id: 'odul', label: () => t('landing.nav.awards') },
  { id: 'afet', label: () => t('landing.nav.disaster') },
  { id: 'kanallar', label: () => t('landing.nav.channels') },
]
</script>

<template>
  <nav class="lp-nav" :aria-label="t('landing.nav.label')">
    <div class="lp-wrap">
      <a class="lp-brand" href="#top" @click="scrollToSection('top', $event)">
        <img src="/logo-s.svg" :alt="t('landing.nav.logoAlt')" />
        <span>TRAC Erzurum</span>
      </a>
      <div class="lp-links">
        <a v-for="link in links" :key="link.id" :href="`#${link.id}`" @click="scrollToSection(link.id, $event)">
          {{ link.label() }}
        </a>
      </div>
      <router-link class="lp-btn" to="/login">{{ t('landing.nav.login') }}</router-link>
    </div>
  </nav>
</template>
