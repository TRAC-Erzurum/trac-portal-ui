<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import AuthBackground from './AuthBackground.vue'
import AuthStamp from './AuthStamp.vue'
import ThemeToggle from './ThemeToggle.vue'
import { AppVersionBox } from '@/components/shared'

const { t } = useI18n()
</script>

<template>
  <div class="relative isolate min-h-screen flex flex-col items-center justify-center gap-4 bg-background px-2 py-3 md:px-4 md:py-8">
    <AuthBackground />

    <div class="relative w-full max-w-220 grid grid-cols-1 md:grid-cols-5 rounded-lg border bg-card text-card-foreground shadow-qsl">
      <div class="absolute inset-1.5 rounded-sm border pointer-events-none" aria-hidden="true" />

      <div class="md:col-span-2 flex md:flex-col items-center gap-4 px-5 py-4 md:px-6 md:py-10 md:text-center border-input border-dashed border-b-2 md:border-b-0 md:border-r-2">
        <router-link to="/" class="relative shrink-0 inline-flex min-h-11 min-w-11 items-center justify-center">
          <img src="/logo-s.svg" alt="TRAC" class="h-14 md:h-28 w-auto" />
        </router-link>
        <div class="min-w-0">
          <p class="font-heading text-xl md:text-3xl font-bold leading-tight mb-0.5 md:mb-2">
            {{ t('brand.portalTitle') }}
          </p>
          <p class="text-xs md:text-sm text-muted-foreground">
            {{ t('brand.tracFull') }}<br>
            {{ t('brand.erzurumBranch') }}
          </p>
        </div>
        <AuthStamp class="hidden md:block mt-auto" />
      </div>

      <div class="md:col-span-3 min-w-0 flex flex-col justify-center px-4 py-6 md:px-12 md:py-10">
        <slot />
      </div>
    </div>

    <div class="flex items-center gap-3">
      <ThemeToggle outline />
      <AppVersionBox />
    </div>
  </div>
</template>
