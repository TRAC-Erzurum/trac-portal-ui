<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useAppVersion } from '@/composables/useAppVersion'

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
        <router-link to="/privacy">{{ t('landing.footer.privacy') }}</router-link>
        <template v-if="githubRepoUrl">
          · <a :href="githubRepoUrl" target="_blank" rel="noopener noreferrer">GitHub</a>
        </template>
        <br />
        {{ t('landing.footer.mapData') }}
      </div>
    </div>
  </footer>
</template>
