<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Search, X } from 'lucide-vue-next'
import IconButton from '@/components/shared/IconButton.vue'
import { Input } from '@/components/ui/input'
import type { AprsSelection, AprsStation } from '@/types/aprs'

const props = defineProps<{
  stations: AprsStation[]
  /** Name of what is followed; the field then only shows it and ends following. */
  following?: string
}>()
const emit = defineEmits<{ select: [selection: AprsSelection]; stop: [] }>()

const MAX_RESULTS = 8

const { t } = useI18n()
const query = ref('')
const open = ref(false)

const needle = computed(() => query.value.trim().toUpperCase())
const matches = computed(() =>
  needle.value ? props.stations.filter((station) => station.callSign.toUpperCase().includes(needle.value)) : [],
)

const groups = computed(() => [
  {
    title: t('aprs.map.searchStation'),
    items: matches.value.slice(0, MAX_RESULTS).map((station) => ({
      label: station.callSign,
      hint: '',
      selection: { type: 'station', callSign: station.callSign } as AprsSelection,
    })),
  },
  {
    title: t('aprs.map.searchCallSign'),
    items: [...new Set(matches.value.map((station) => station.baseCallSign))].slice(0, MAX_RESULTS).map((baseCallSign) => ({
      label: baseCallSign,
      hint: t('aprs.map.allSsids'),
      selection: { type: 'callSign', baseCallSign } as AprsSelection,
    })),
  },
].filter((group) => group.items.length))

function pick(selection: AprsSelection) {
  emit('select', selection)
  query.value = ''
  open.value = false
}

function pickFirst() {
  const first = groups.value[0]?.items[0]
  if (first) pick(first.selection)
}
</script>

<template>
  <div class="relative" @keydown.esc="open = false">
    <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
    <Input
      :model-value="props.following || query"
      :readonly="!!props.following"
      type="text"
      class="w-full bg-background/90 pl-9 pr-9 font-mono text-sm shadow-md"
      :placeholder="t('aprs.map.search')"
      :aria-label="t('aprs.map.search')"
      @focus="open = true"
      @update:model-value="(value) => { query = String(value); open = true }"
      @keydown.enter="pickFirst"
    />
    <IconButton
      v-if="props.following || query"
      :label="props.following ? t('aprs.map.showAll') : t('common.clear')"
      size="icon-xs"
      class="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground"
      @click="props.following ? emit('stop') : (query = '')"
    >
      <X class="size-4" aria-hidden="true" />
    </IconButton>

    <div
      v-if="open && !props.following && groups.length"
      class="absolute inset-x-0 top-full mt-1 max-h-[40dvh] overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-md"
    >
      <div v-for="group in groups" :key="group.title">
        <p class="px-2 py-1 text-xs text-muted-foreground">{{ group.title }}</p>
        <button
          v-for="item in group.items"
          :key="item.label"
          type="button"
          class="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          @click="pick(item.selection)"
        >
          <span class="font-mono">{{ item.label }}</span>
          <span v-if="item.hint" class="text-xs text-muted-foreground">{{ item.hint }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
