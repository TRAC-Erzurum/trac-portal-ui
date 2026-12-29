<script setup lang="ts">
/** Head of the station box: symbol, call sign, how the packet travelled and what the station is. */
import { computed } from 'vue'
import AprsLinkBadge from '@/components/aprs/AprsLinkBadge.vue'
import AprsSymbol from '@/components/aprs/AprsSymbol.vue'
import type { AprsStation } from '@/types/aprs'

const props = defineProps<{ station: AprsStation }>()

/** Left out for DMR, where the badge and the route already say it. */
const subtitle = computed(() =>
  props.station.link === 'dmr'
    ? ''
    : [props.station.label, props.station.device?.model].filter(Boolean).join(' · '),
)
</script>

<template>
  <div class="flex min-w-0 items-start gap-2">
    <AprsSymbol :symbol="station.symbol" :device="station.device" />
    <div class="min-w-0">
      <div class="flex min-h-6 flex-wrap items-center gap-1.5">
        <span class="font-mono text-sm font-semibold">{{ station.callSign }}</span>
        <AprsLinkBadge v-if="station.link" :link="station.link" />
      </div>
      <p v-if="subtitle" class="text-xs font-normal text-muted-foreground">
        {{ subtitle }}
      </p>
    </div>
  </div>
</template>
