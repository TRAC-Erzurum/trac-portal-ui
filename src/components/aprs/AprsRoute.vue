<script setup lang="ts">
/**
 * The packet's way to APRS-IS as a chain of icons: dotted leg over radio, solid over internet.
 * Names appear only under real stations and the DMR network; the role is in the tooltip.
 */
import { useI18n } from 'vue-i18n'
import { Cloud, Network, RadioTower, Router } from 'lucide-vue-next'
import HandheldIcon from '@/components/aprs/HandheldIcon'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { AprsHop } from '@/types/aprs'

defineProps<{ hops: AprsHop[] }>()

const { t } = useI18n()

const ICONS = { radio: HandheldIcon, digipeater: RadioTower, igate: Router, dmr: Network, internet: Cloud }

function describe(hop: AprsHop): string {
  const role = t(`aprs.map.hop.${hop.role}`)
  return hop.callSign ? `${role}: ${hop.callSign}` : role
}
</script>

<template>
  <ol class="flex flex-wrap items-start gap-y-1.5 border-t pt-2.5" :aria-label="t('aprs.map.route')">
    <li v-for="(hop, index) in hops" :key="index" class="flex items-start" :class="index ? 'flex-[1_0_auto]' : 'flex-none'">
      <span
        v-if="index"
        class="mx-1 mt-3 block min-w-3.5 flex-1 border-muted-foreground"
        :class="hop.role === 'internet' ? 'border-t opacity-70' : 'border-t-2 border-dotted'"
        aria-hidden="true"
      />
      <Tooltip tap disable-closing-trigger>
        <TooltipTrigger as-child>
          <button
            type="button"
            class="flex flex-col items-center gap-0.5 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            :aria-label="describe(hop)"
          >
            <span class="flex size-6.5 items-center justify-center rounded-full bg-muted">
              <component :is="ICONS[hop.role]" class="size-4" aria-hidden="true" />
            </span>
            <span
              v-if="hop.callSign"
              class="text-xs font-medium whitespace-nowrap"
              :class="hop.role !== 'dmr' && 'font-mono'"
            >{{ hop.callSign }}</span>
          </button>
        </TooltipTrigger>
        <TooltipContent class="max-w-64">{{ describe(hop) }}</TooltipContent>
      </Tooltip>
    </li>
  </ol>
</template>
