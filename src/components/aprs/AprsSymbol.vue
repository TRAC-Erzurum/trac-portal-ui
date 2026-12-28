<script setup lang="ts">
import { computed } from 'vue'
import { MapPin } from 'lucide-vue-next'
import TapTooltip from '@/components/aprs/TapTooltip.vue'
// Symbol sheets from https://github.com/hessu/aprs-symbols, see COPYRIGHT.md next to them.
import primarySheet from '@/assets/aprs-symbols/aprs-symbols-24-0@2x.png'
import alternateSheet from '@/assets/aprs-symbols/aprs-symbols-24-1@2x.png'
import overlaySheet from '@/assets/aprs-symbols/aprs-symbols-24-2@2x.png'
import type { AprsSendingDevice, AprsSymbolCode } from '@/types/aprs'

const props = defineProps<{
  symbol: AprsSymbolCode | null
  device: AprsSendingDevice | null
}>()

const CELL = 24
const COLUMNS = 16

/** Position of a character's cell; `null` outside the sheet ('!' to '~'). */
function cell(char: string): string | null {
  const index = char.charCodeAt(0) - 33
  if (char.length !== 1 || !(index >= 0 && index <= 93)) return null
  return `-${(index % COLUMNS) * CELL}px -${Math.floor(index / COLUMNS) * CELL}px`
}

const style = computed(() => {
  if (!props.symbol) return null
  const { table, code } = props.symbol
  const position = cell(code)
  if (!position) return null

  // The first layer is drawn on top.
  let layers: [string, string][]
  if (table === '/') layers = [[primarySheet, position]]
  else if (table === '\\') layers = [[alternateSheet, position]]
  else if (/^[0-9A-Za-z]$/.test(table)) {
    layers = [[overlaySheet, cell(table)!], [alternateSheet, position]]
  } else return null

  return {
    backgroundImage: layers.map(([sheet]) => `url("${sheet}")`).join(', '),
    backgroundPosition: layers.map(([, at]) => at).join(', '),
    backgroundSize: `${COLUMNS * CELL}px ${6 * CELL}px`,
  }
})

const deviceName = computed(() => [props.device?.vendor, props.device?.model].filter(Boolean).join(' '))
</script>

<template>
  <TapTooltip v-if="deviceName" :text="deviceName">
    <button
      type="button"
      class="relative z-10 flex size-6 shrink-0 items-center justify-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      :aria-label="deviceName"
    >
      <span v-if="style" class="block size-6 bg-no-repeat" :style="style" aria-hidden="true" />
      <MapPin v-else class="size-5 text-muted-foreground" aria-hidden="true" />
    </button>
  </TapTooltip>
  <span v-else class="flex size-6 shrink-0 items-center justify-center" aria-hidden="true">
    <span v-if="style" class="block size-6 bg-no-repeat" :style="style" />
    <MapPin v-else class="size-5 text-muted-foreground" />
  </span>
</template>
