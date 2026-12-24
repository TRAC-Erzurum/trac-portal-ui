<script setup lang="ts">
import { IconButton } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Monitor, Moon, Sun } from 'lucide-vue-next'
import { useThemeStore } from '@/stores/theme'

/** `outline` is the boxed, 44px toggle under the auth card. */
const props = defineProps<{ outline?: boolean }>()

const { t } = useI18n()
const themeStore = useThemeStore()

const currentLabel = computed(() => t(`theme.${themeStore.mode}`))
const icon = computed(() => ({ system: Monitor, dark: Moon, light: Sun })[themeStore.mode])
</script>

<template>
  <Tooltip v-if="props.outline">
    <TooltipTrigger as-child>
      <Button variant="outline" size="icon" class="size-11" :aria-label="currentLabel" @click="themeStore.cycleMode()">
        <component :is="icon" class="size-4" aria-hidden="true" />
      </Button>
    </TooltipTrigger>
    <TooltipContent>{{ currentLabel }}</TooltipContent>
  </Tooltip>
  <IconButton v-else :label="currentLabel" @click="themeStore.cycleMode()">
    <component :is="icon" class="size-4" />
  </IconButton>
</template>
