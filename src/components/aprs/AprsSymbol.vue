<script setup lang="ts">
import { computed } from 'vue'
import { MapPin } from 'lucide-vue-next'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { aprsSymbolLayers, SYMBOL_BACKGROUND_SIZE } from '@/components/aprs/symbolSheet'
import type { AprsSendingDevice, AprsSymbolCode } from '@/types/aprs'

const props = defineProps<{
  symbol: AprsSymbolCode | null
  device: AprsSendingDevice | null
}>()

const style = computed(() => {
  const layers = aprsSymbolLayers(props.symbol)
  if (!layers) return null
  return {
    backgroundImage: layers.map(({ sheet }) => `url("${sheet}")`).join(', '),
    backgroundPosition: layers.map(({ position }) => position).join(', '),
    backgroundSize: SYMBOL_BACKGROUND_SIZE,
  }
})

const deviceName = computed(() => [props.device?.vendor, props.device?.model].filter(Boolean).join(' '))
</script>

<template>
  <Tooltip v-if="deviceName" tap disable-closing-trigger>
    <TooltipTrigger as-child>
      <button
        type="button"
        class="relative z-10 flex size-6 shrink-0 items-center justify-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        :aria-label="deviceName"
      >
        <span v-if="style" class="block size-6 bg-no-repeat" :style="style" aria-hidden="true" />
        <MapPin v-else class="size-5 text-muted-foreground" aria-hidden="true" />
      </button>
    </TooltipTrigger>
    <TooltipContent class="max-w-64">{{ deviceName }}</TooltipContent>
  </Tooltip>
  <span v-else class="flex size-6 shrink-0 items-center justify-center" aria-hidden="true">
    <span v-if="style" class="block size-6 bg-no-repeat" :style="style" />
    <MapPin v-else class="size-5 text-muted-foreground" />
  </span>
</template>
