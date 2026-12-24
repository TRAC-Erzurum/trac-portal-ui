<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import LangToggle from '@/components/layout/LangToggle.vue'
import ThemeToggle from '@/components/layout/ThemeToggle.vue'
import { AppVersionBox, GithubMarkIcon, IconButton } from '@/components/shared'
import { useAppVersion } from '@/composables'

defineProps<{
  /** Hides the theme and language toggles where the layout offers them elsewhere. */
  hideToggles?: boolean
}>()

const { t } = useI18n()
const { githubRepoUrl } = useAppVersion()

const githubHref = computed(() => (githubRepoUrl.value ?? '').trim() || '')
</script>

<template>
  <footer class="border-t mt-6 pt-4 flex-shrink-0">
    <div class="flex justify-between items-center text-xs text-muted-foreground/80 gap-2 flex-wrap">
      <div class="flex min-w-0 flex-wrap items-center gap-2">
        <AppVersionBox />
      </div>
      <p class="shrink-0">© {{ new Date().getFullYear() }} YM9KE
      </p>
      <div class="flex shrink-0 items-center gap-2">
        <ThemeToggle v-if="!hideToggles" />
        <LangToggle v-if="!hideToggles" class="hidden" />
        <IconButton
          v-if="githubHref"
          as="a"
          :href="githubHref"
          target="_blank"
          rel="noopener noreferrer"
          :label="t('footer.githubProjectAria')"
        >
          <GithubMarkIcon class="size-3.5" />
        </IconButton>
        <span>73!</span>
      </div>
    </div>
  </footer>
</template>
