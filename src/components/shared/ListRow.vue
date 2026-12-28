<script setup lang="ts">
import { computed, type HTMLAttributes } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import ActionMenu, { type ActionMenuItem } from './ActionMenu.vue'
import StatusDot from './StatusDot.vue'
import type { Tone } from '@/lib/tone'
import { cn } from '@/lib/utils'

export interface ListRowField {
  label: string
  value: string | number
  /** Right-aligned with tabular digits */
  numeric?: boolean
  /** 1 (default) always, 2 from a 720px list, 3 above 900px. The stacked layout shows all. */
  priority?: 1 | 2 | 3
  /** Column width: `md` (default, 7rem; numeric values 6rem) or `lg` (10rem) */
  width?: 'md' | 'lg'
}

export interface ListRowStatus {
  label: string
  tone: Tone
}

export interface ListRowMedia {
  src: string
  alt: string
  /** `right` (default): 64px square thumbnail (D69). `left`: 4:3 preview (D70). */
  side?: 'left' | 'right'
  /** Number of photos; a badge shows when above 1 */
  count?: number
}

/**
 * One row of a list (#182, D54/D55). Stacked below `lg` or in a list narrower than 560px,
 * columns otherwise; it measures its own width, so it works in pages, tabs and widgets.
 *
 * Interaction: a row never navigates. It is either not clickable, or `clickable`: the title is a
 * button covering the row that emits `select` (open a Sheet). A page is reached through a button in
 * the `actions` slot (`RowLinkButton`). `menu` is the wide-screen "⋯" (below `lg` put the actions
 * in the Sheet footer). Buttons in the `actions` slot stay visible on every screen.
 */
interface Props {
  title: string
  titleSecondary?: string
  subtitle?: string
  description?: string
  fields?: ListRowField[]
  /**
   * 0 to 2 exception statuses (D56). Pass `[]` for normal rows of a type that has statuses so
   * the columns stay aligned; omit for types without statuses.
   */
  status?: ListRowStatus[]
  clickable?: boolean
  media?: ListRowMedia
  /** Wide-screen "⋯" menu. Pass `[]` to keep its space in a list where other rows have one. */
  menu?: ActionMenuItem[]
  /** Closed or refuted items */
  dimmed?: boolean
  class?: HTMLAttributes['class']
}

// Extra listeners and attributes are dropped, so a caller cannot turn the row into a link.
defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<Props>(), {
  titleSecondary: undefined,
  subtitle: undefined,
  description: undefined,
  fields: () => [],
  status: undefined,
  clickable: false,
  media: undefined,
  menu: undefined,
  dimmed: false,
  class: undefined,
})

const emit = defineEmits<{
  /** Row activated (`clickable`): open a Sheet */
  select: []
}>()

const slots = defineSlots<{
  /** Inline after the title: the `EyeOff` of a hidden item, gözlem status dots */
  'title-suffix'?: () => unknown
  /** Direct icon buttons that stay in the row (go to page, download, full-screen preview; D55) */
  actions?: () => unknown
  /** Replaces the `media` image */
  media?: () => unknown
  /** Small icon before the title, e.g. an APRS symbol */
  leading?: () => unknown
  /** Line under the subtitle with its own links (`relative z-10` to sit above the row button) */
  meta?: () => unknown
}>()

const isWide = useMediaQuery('(min-width: 1024px)')
const mediaSide = computed(() => props.media?.side ?? 'right')
const hasMedia = computed(() => !!props.media || !!slots.media)

const PRIORITY_CLASS: Record<1 | 2 | 3, string> = {
  1: '',
  2: 'lg:@min-[560px]:@max-[720px]:hidden',
  3: 'lg:@min-[560px]:@max-[901px]:hidden',
}

function fieldClass(field: ListRowField) {
  return cn(
    'min-w-0 lg:@min-[560px]:shrink-0',
    field.width === 'lg' ? 'lg:@min-[560px]:w-40' : field.numeric ? 'lg:@min-[560px]:w-24' : 'lg:@min-[560px]:w-28',
    field.numeric && 'lg:@min-[560px]:text-right',
    PRIORITY_CLASS[field.priority ?? 1],
  )
}

const stretched =
  'text-left outline-hidden after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset'
</script>

<template>
  <div class="@container">
    <div
      data-slot="list-row"
      :class="cn(
        'group relative flex items-start gap-3 border-b border-border px-1.5 py-3 lg:@min-[560px]:items-center',
        props.clickable && 'cursor-pointer hover:bg-accent/50',
        props.dimmed && 'opacity-70',
        props.class,
      )"
    >
      <div v-if="hasMedia && mediaSide === 'left'" class="h-13.5 w-18 shrink-0 lg:h-18 lg:w-24">
        <slot name="media">
          <img :src="props.media!.src" :alt="props.media!.alt" loading="lazy" class="size-full rounded border border-border object-cover">
        </slot>
      </div>

      <div v-if="slots.leading" class="flex shrink-0 self-center">
        <slot name="leading" />
      </div>

      <div class="flex min-w-0 flex-1 flex-col gap-1.5 lg:@min-[560px]:flex-row lg:@min-[560px]:items-center lg:@min-[560px]:gap-4">
        <div class="min-w-0 flex-1">
          <div class="flex items-start gap-2">
            <div class="flex min-w-0 flex-1 items-center gap-1.5">
              <component
                :is="props.clickable ? 'button' : 'span'"
                :type="props.clickable ? 'button' : undefined"
                :class="cn('min-w-0 truncate font-semibold', props.clickable && stretched)"
                @click="props.clickable && emit('select')"
              >
                {{ props.title }}<span v-if="props.titleSecondary" class="font-normal"> · {{ props.titleSecondary }}</span>
              </component>
              <slot name="title-suffix" />
            </div>
            <div v-if="props.status?.length" class="flex shrink-0 flex-col items-end gap-0.5 lg:@min-[560px]:hidden">
              <StatusDot v-for="item in props.status" :key="item.label" :tone="item.tone">{{ item.label }}</StatusDot>
            </div>
          </div>
          <p v-if="props.subtitle" class="truncate text-sm text-muted-foreground">{{ props.subtitle }}</p>
          <p v-if="props.description" class="line-clamp-2 text-sm lg:@min-[560px]:line-clamp-1">{{ props.description }}</p>
          <slot name="meta" />
        </div>

        <dl v-if="props.fields.length" class="flex flex-wrap gap-x-5 gap-y-1 lg:@min-[560px]:shrink-0 lg:@min-[560px]:flex-nowrap lg:@min-[560px]:gap-x-4">
          <div v-for="field in props.fields" :key="field.label" :class="fieldClass(field)">
            <dt class="truncate text-3xs tracking-wide text-muted-foreground uppercase">{{ field.label }}</dt>
            <dd :class="cn('truncate text-sm', field.numeric && 'tabular-nums')">{{ field.value }}</dd>
          </div>
        </dl>

        <div v-if="props.status" class="hidden w-36 shrink-0 flex-col items-start gap-0.5 lg:@min-[560px]:flex">
          <StatusDot v-for="item in props.status" :key="item.label" :tone="item.tone">{{ item.label }}</StatusDot>
        </div>
      </div>

      <div v-if="hasMedia && mediaSide === 'right'" class="relative size-16 shrink-0">
        <slot name="media">
          <img :src="props.media!.src" :alt="props.media!.alt" loading="lazy" class="size-full rounded-md object-cover">
        </slot>
        <span
          v-if="(props.media?.count ?? 0) > 1"
          class="absolute right-0.5 bottom-0.5 rounded-sm bg-background/90 px-1 text-3xs font-semibold tabular-nums"
        >{{ props.media!.count }}</span>
      </div>

      <div v-if="slots.actions" class="relative z-10 flex shrink-0 items-center gap-1 self-center">
        <slot name="actions" />
      </div>

      <div v-if="props.menu && isWide" class="flex w-8 shrink-0 justify-end self-center">
        <ActionMenu
          v-if="props.menu.length"
          :actions="props.menu"
          :visible="0"
          class="relative z-10 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 has-[[data-state=open]]:opacity-100 [@media(hover:none)]:opacity-100"
        />
      </div>
    </div>
  </div>
</template>
