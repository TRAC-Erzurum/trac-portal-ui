<script setup lang="ts">
import { Toaster } from 'vue-sonner'
import 'vue-sonner/style.css'
import { useThemeStore } from '@/stores/theme'
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useMediaQuery } from '@vueuse/core'
import ConfirmDialogHost from '@/components/shared/ConfirmDialogHost.vue'
import CookieConsent from '@/components/shared/CookieConsent.vue'
import FeedbackSheet from '@/components/feedback/FeedbackSheet.vue'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useAuthStore } from '@/stores/auth'

const themeStore = useThemeStore()
const authStore = useAuthStore()
const { isAuthenticated } = storeToRefs(authStore)
const toasterTheme = computed(() => {
  if (themeStore.mode === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return themeStore.mode
})

// Below `lg` toasts sit above the capsule row. vue-sonner has its own, narrower mobile
// breakpoint, so both offsets are set.
const isWide = useMediaQuery('(min-width: 64rem)')
const toastOffset = { bottom: 'calc(6rem + env(safe-area-inset-bottom, 0px))' }
</script>

<template>
  <TooltipProvider>
    <!-- One profile to another reloads the page. -->
    <router-view v-slot="{ Component, route }">
      <component :is="Component" :key="route.name === 'profile' ? String(route.params.id) : undefined" />
    </router-view>
    <FeedbackSheet v-if="isAuthenticated" />
    <CookieConsent />
    <ConfirmDialogHost />
  </TooltipProvider>
  <Toaster
    :position="isWide ? 'bottom-right' : 'bottom-center'"
    :offset="isWide ? undefined : toastOffset"
    :mobile-offset="toastOffset"
    :theme="toasterTheme"
    rich-colors
  />
</template>
