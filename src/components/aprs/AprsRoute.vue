<script setup lang="ts">
/**
 * The packet's way to APRS-IS as a chain of icons: dotted leg over radio, solid over internet.
 * Call signs appear only under real stations; the role, the leg and the DMR network name are in the tooltips.
 */
import { useI18n } from 'vue-i18n'
import { Cloud, Network, RadioTower, Router } from 'lucide-vue-next'
import HandheldIcon from '@/components/aprs/HandheldIcon'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { AprsHop } from '@/types/aprs'

defineProps<{ hops: AprsHop[] }>()

const { t } = useI18n()

const ICONS = { radio: HandheldIcon, digipeater: RadioTower, igate: Router, dmr: Network, internet: Cloud }

/** The leg that leads to a hop. */
function leg(hop: AprsHop): string {
  return t(`aprs.map.link.${hop.role === 'internet' ? 'internet' : 'rf'}`)
}

function describe(hop: AprsHop, index: number): string {
  const role = t(`aprs.map.hop.${hop.role}`)
  const name = hop.callSign ? `${role}: ${hop.callSign}` : role
  return index ? `${name} · ${leg(hop)}` : name
}
</script>

<template>
  <ol class="flex flex-wrap items-start gap-y-1.5 border-t pt-2.5" :aria-label="t('aprs.map.route')">
    <li v-for="(hop, index) in hops" :key="index" class="flex items-start" :class="index ? 'flex-[1_0_auto]' : 'flex-none'">
      <!-- The trigger is taller than the line so that it can be hovered and tapped. -->
      <Tooltip v-if="index" tap disable-closing-trigger>
        <TooltipTrigger as-child>
          <span class="mx-1 flex h-6.5 min-w-3.5 flex-1 items-center" aria-hidden="true">
            <span
              class="block w-full border-muted-foreground"
              :class="hop.role === 'internet' ? 'border-t opacity-70' : 'border-t-2 border-dotted'"
            />
          </span>
        </TooltipTrigger>
        <TooltipContent class="max-w-64">{{ leg(hop) }}</TooltipContent>
      </Tooltip>
      <Tooltip tap disable-closing-trigger>
        <TooltipTrigger as-child>
          <button
            type="button"
            class="flex flex-col items-center gap-0.5 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            :aria-label="describe(hop, index)"
          >
            <span class="flex size-6.5 items-center justify-center rounded-full bg-muted">
              <component :is="ICONS[hop.role]" class="size-4" aria-hidden="true" />
            </span>
            <span
              v-if="hop.callSign && hop.role !== 'dmr'"
              class="font-mono text-xs font-medium whitespace-nowrap"
            >{{ hop.callSign }}</span>
          </button>
        </TooltipTrigger>
        <TooltipContent class="max-w-64">{{ describe(hop, index) }}</TooltipContent>
      </Tooltip>
    </li>
  </ol>
</template>
