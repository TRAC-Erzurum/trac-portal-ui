<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ToolbarFilter from './ToolbarFilter.vue'
import type { FilterOption, OptionsListFilter } from '@/lib/filters'
import { TONE_DOT_CLASS, TONE_TEXT_CLASS, type Tone } from '@/lib/tone'
import { cn } from '@/lib/utils'

/** The shortcut of D58: "● 2 onay bekliyor". Clicking toggles one filter value. */
export interface ListShortcut {
  /** Filter query parameter, e.g. `status` */
  key: string
  /** Exception value the shortcut sets, e.g. `UNCONFIRMED` */
  value: string
  /** The filter's current value */
  current: string
  /** Facet count of `value`; the shortcut is hidden at 0 */
  count: number
  /** Full text including the count, e.g. `t('list.shortcut.unconfirmed', { count })` */
  label: string
  tone: Tone
}

/** Line between the toolbar and the list (#182, D58): count, shortcut and sort. */
interface Props {
  total: number
  /** Loaded rows; omit to show the total only (lists without paging, D70) */
  shown?: number
  entity: string
  /** Hides the count and the shortcut while loading; the sort stays */
  loading?: boolean
  shortcut?: ListShortcut
  /** Current sort key */
  sort?: string
  /** Default first. Omit (or pass one) for lists with a single order. */
  sortOptions?: FilterOption[]
}

const props = withDefaults(defineProps<Props>(), {
  shown: undefined,
  loading: false,
  shortcut: undefined,
  sort: undefined,
  sortOptions: () => [],
})

const emit = defineEmits<{
  /** `{ sort }` or the shortcut's filter; pass to `useListQuery().set` */
  change: [values: Record<string, string>]
}>()

const { t } = useI18n()

const sortFilter = computed<OptionsListFilter>(() => ({
  key: 'sort',
  label: t('list.sort'),
  value: props.sort || props.sortOptions[0]?.value || '',
  defaultValue: props.sortOptions[0]?.value,
  options: props.sortOptions,
}))

function toggleShortcut() {
  const shortcut = props.shortcut!
  emit('change', { [shortcut.key]: shortcut.current === shortcut.value ? '' : shortcut.value })
}
</script>

<template>
  <div data-slot="list-count-line" class="flex min-h-8 items-center justify-between gap-2 text-sm text-muted-foreground">
    <div class="flex min-w-0 flex-wrap items-center gap-x-1.5">
      <template v-if="!props.loading">
        <span>
          {{ props.shown === undefined ? props.total : `${props.shown}/${props.total}` }} {{ props.entity }}
        </span>
        <template v-if="props.shortcut && props.shortcut.count > 0">
          <span aria-hidden="true">·</span>
          <button
            type="button"
            :aria-pressed="props.shortcut.current === props.shortcut.value"
            :class="cn(
              'inline-flex items-center gap-1.5 rounded-sm font-medium outline-hidden hover:underline focus-visible:ring-2 focus-visible:ring-ring aria-pressed:underline',
              TONE_TEXT_CLASS[props.shortcut.tone],
            )"
            @click="toggleShortcut"
          >
            <span :class="cn('size-2 rounded-full', TONE_DOT_CLASS[props.shortcut.tone])" aria-hidden="true" />
            {{ props.shortcut.label }}
          </button>
        </template>
      </template>
    </div>
    <ToolbarFilter v-if="props.sortOptions.length > 1" variant="sort" :filter="sortFilter" @change="emit('change', $event)" />
  </div>
</template>
