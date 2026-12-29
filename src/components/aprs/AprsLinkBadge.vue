<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Globe, Radio, Server } from 'lucide-vue-next'
import type { AprsLink } from '@/types/aprs'

const props = defineProps<{ link: AprsLink }>()

const { t } = useI18n()

const ICONS = { dmr: Server, rf: Radio, internet: Globe }
</script>

<template>
  <span
    class="inline-flex items-center gap-1 rounded border bg-muted px-1.5 text-xs font-medium whitespace-nowrap"
  >
    <component :is="ICONS[props.link]" class="size-3" aria-hidden="true" />
    {{ t(`aprs.map.link.${props.link}`) }}
  </span>
</template>
