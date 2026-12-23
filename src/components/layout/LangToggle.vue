<script setup lang="ts">
import { IconButton } from '@/components/shared'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Globe } from 'lucide-vue-next'
import { useLocaleStore, type LocaleMode } from '@/stores/locale'

const { t } = useI18n()
const localeStore = useLocaleStore()

const locales: { value: LocaleMode; label: string; isSystem?: boolean }[] = [
  { value: 'system', label: 'A', isSystem: true },
  { value: 'tr', label: 'TR' },
  { value: 'en', label: 'EN' },
]

function cycleLocale() {
  const currentIndex = locales.findIndex(l => l.value === localeStore.mode)
  const nextIndex = (currentIndex + 1) % locales.length
  const nextLocale = locales[nextIndex]
  if (nextLocale) {
    localeStore.setMode(nextLocale.value)
  }
}

const currentLocale = computed(() => locales.find(l => l.value === localeStore.mode))
const currentLabel = computed(() => t(`locale.${localeStore.mode}`))
</script>

<template>
  <IconButton :label="currentLabel" @click="cycleLocale">
    <Globe v-if="currentLocale?.isSystem" class="h-4 w-4" />
    <span v-else class="text-xs font-semibold" aria-hidden="true">{{ currentLocale?.label }}</span>
  </IconButton>
</template>
