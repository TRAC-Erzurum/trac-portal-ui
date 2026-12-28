<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useAppVersion } from '@/composables/useAppVersion'
import { HELP_URL } from '@/constants/links'

const { t } = useI18n()
const { githubRepoUrl } = useAppVersion()
</script>

<template>
  <footer class="lp-footer">
    <div class="lp-wrap">
      <div>
        <b>{{ t('landing.footer.org') }}</b><br />
        {{ t('landing.footer.developedBy') }}
      </div>
      <div>
        <router-link to="/map">{{ t('landing.footer.map') }}</router-link> ·
        <router-link to="/communication-channels">{{ t('landing.footer.channels') }}</router-link> ·
        <router-link to="/privacy">{{ t('landing.footer.privacy') }}</router-link> ·
        <router-link to="/licenses">{{ t('licenses.title') }}</router-link> ·
        <a :href="HELP_URL" target="_blank" rel="noopener noreferrer">{{ t('nav.help') }}</a>
        <template v-if="githubRepoUrl">
          · <a :href="githubRepoUrl" target="_blank" rel="noopener noreferrer">GitHub</a>
        </template>
      </div>
    </div>
  </footer>
</template>
