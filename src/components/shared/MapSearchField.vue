<script setup lang="ts">
/** The one search field of `/map`: the text is looked up as a QTH locator and in the APRS stations. */
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { onClickOutside } from '@vueuse/core'
import { Search, X } from 'lucide-vue-next'
import IconButton from '@/components/shared/IconButton.vue'
import { Input } from '@/components/ui/input'
import { parseLocatorForMap } from '@/lib/maidenhead'
import type { AprsSelection, AprsStation } from '@/types/aprs'

const props = defineProps<{
  modelValue: string
  signedIn: boolean
  /** Empty while the APRS layer is off. */
  stations: AprsStation[]
  /** Name of what is followed; the field then only shows it and ends following. */
  following?: string
}>()
const emit = defineEmits<{
  'update:modelValue': [value: string]
  locator: [locator: string]
  select: [selection: AprsSelection]
  clear: []
  stop: []
  openPanel: []
}>()

const MAX_RESULTS = 8

const { t } = useI18n()
const open = ref(false)
const root = useTemplateRef<HTMLElement>('root')
onClickOutside(root, () => (open.value = false))

const needle = computed(() => props.modelValue.trim().toUpperCase())
const matches = computed(() =>
  needle.value ? props.stations.filter((station) => station.callSign.toUpperCase().includes(needle.value)) : [],
)
/** Only when the whole text is a locator, not merely its beginning. */
const locator = computed(() =>
  parseLocatorForMap(needle.value)?.forConversion === needle.value ? needle.value : null,
)

interface Result {
  label: string
  hint: string
  run: () => void
}

const aprsResult = (label: string, hint: string, selection: AprsSelection): Result => ({
  label,
  hint,
  run: () => emit('select', selection),
})

const groups = computed(() => {
  const place = locator.value
  return [
    {
      title: t('map.searchLocator'),
      items: place
        ? [{ label: place, hint: t('map.goToLocator'), run: () => emit('locator', place) }]
        : [],
    },
    {
      title: t('aprs.map.searchStation'),
      items: matches.value.slice(0, MAX_RESULTS).map((station) =>
        aprsResult(station.callSign, '', { type: 'station', callSign: station.callSign })),
    },
    {
      title: t('aprs.map.searchCallSign'),
      items: [...new Set(matches.value.map((station) => station.baseCallSign))].slice(0, MAX_RESULTS).map(
        (baseCallSign) => aprsResult(baseCallSign, t('aprs.map.allSsids'), { type: 'callSign', baseCallSign })),
    },
  ].filter((group) => group.items.length)
})

function pick(result: Result) {
  open.value = false
  result.run()
}

function pickFirst() {
  const first = groups.value[0]?.items[0]
  if (first && !props.following) pick(first)
}

function type(value: string | number) {
  open.value = true
  emit('update:modelValue', String(value))
}
</script>

<template>
  <div
    ref="root"
    :class="[
      'relative w-full',
      props.signedIn ? 'trac-glass max-lg:h-12 max-lg:flex max-lg:items-center rounded-full lg:max-w-xs' : 'max-w-xs',
    ]"
    @keydown.esc="open = false"
  >
    <!-- Signed in on narrow, the leading icon opens the search and measure sheet -->
    <IconButton
      v-if="props.signedIn"
      :label="t('mapSearch.openSearch')"
      class="absolute left-1.5 top-1/2 -translate-y-1/2 rounded-full lg:hidden"
      @click="emit('openPanel')"
    >
      <Search class="size-4" aria-hidden="true" />
    </IconButton>
    <Search
      :class="[
        'pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground',
        props.signedIn && 'max-lg:hidden',
      ]"
      aria-hidden="true"
    />
    <Input
      :model-value="props.following || props.modelValue"
      :readonly="!!props.following"
      type="text"
      :class="[
        'w-full font-mono text-sm placeholder:text-muted-foreground/50',
        props.signedIn
          ? 'rounded-full border-0 bg-transparent dark:bg-transparent shadow-none pl-9 max-lg:h-full max-lg:pl-12'
          : 'pl-9 bg-background/90 border shadow-md',
        (props.following || props.modelValue) && 'pr-9',
      ]"
      :placeholder="t('map.search')"
      :aria-label="t('map.search')"
      @focus="open = true"
      @update:model-value="type"
      @keydown.enter="pickFirst"
    />
    <IconButton
      v-if="props.following || props.modelValue"
      :label="props.following ? t('aprs.map.stopFollowing') : t('common.clear')"
      size="icon-xs"
      class="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground"
      @click="props.following ? emit('stop') : emit('clear')"
    >
      <X class="size-4" aria-hidden="true" />
    </IconButton>

    <!-- The field sits at the bottom of the map, except signed in on narrow. -->
    <div
      v-if="open && !props.following && groups.length"
      :class="[
        'absolute inset-x-0 max-h-[40dvh] overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-md',
        props.signedIn ? 'max-lg:top-full max-lg:mt-1 lg:bottom-full lg:mb-1' : 'bottom-full mb-1',
      ]"
    >
      <div v-for="group in groups" :key="group.title">
        <p class="px-2 py-1 text-xs text-muted-foreground">{{ group.title }}</p>
        <button
          v-for="item in group.items"
          :key="item.label"
          type="button"
          class="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          @click="pick(item)"
        >
          <span class="font-mono">{{ item.label }}</span>
          <span v-if="item.hint" class="text-xs text-muted-foreground">{{ item.hint }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
