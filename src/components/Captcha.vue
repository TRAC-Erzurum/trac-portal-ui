<script setup lang="ts">
import { computed } from 'vue'
import VueTurnstile from 'vue-turnstile'
import { useMediaQuery } from '@vueuse/core'
import { useThemeStore } from '@/stores/theme'

const model = defineModel<string>({ default: '' })

const themeStore = useThemeStore()

const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || ''

const theme = computed(() => {
  if (themeStore.mode === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return themeStore.mode
})

// Turnstile reads its size once at render; the key re-renders it when the breakpoint changes.
const isSmUp = useMediaQuery('(min-width: 640px)')
const size = computed(() => (isSmUp.value ? 'normal' : 'compact'))

defineExpose({ isEnabled: !!siteKey })
</script>

<template>
  <VueTurnstile
    v-if="!!siteKey"
    :key="size"
    :site-key="siteKey"
    v-model="model"
    :theme="theme"
    :size="size"
  />
</template>
