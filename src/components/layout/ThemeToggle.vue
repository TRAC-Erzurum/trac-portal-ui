<script setup lang="ts">
import { IconButton } from '@/components/shared'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Monitor, Moon, Sun } from 'lucide-vue-next'
import { useThemeStore } from '@/stores/theme'

const { t } = useI18n()
const themeStore = useThemeStore()

const currentLabel = computed(() => t(`theme.${themeStore.mode}`))
</script>

<template>
  <IconButton :label="currentLabel" @click="themeStore.cycleMode()">
    <Monitor v-if="themeStore.mode === 'system'" class="size-4" />
    <Moon v-else-if="themeStore.mode === 'dark'" class="size-4" />
    <Sun v-else class="size-4" />
  </IconButton>
</template>
