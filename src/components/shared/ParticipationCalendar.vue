<!--
  Grid of weeks (columns, Monday first) by weekdays (rows) over a date window.
  One row of weeks from 760px of width, two rows below; it never scrolls sideways.
  `days` lists only the days that had a çevrim.

  <ParticipationCalendar :from="'2026-01-01'" :to="'2026-12-31'" :days="days" selectable @select="..." />
-->
<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useResizeObserver } from '@vueuse/core'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useFormat } from '@/composables/useFormat'
import type { CalendarDay } from '@/types/profile-stats'

const props = defineProps<{
  from: string
  to: string
  days: CalendarDay[]
  /** Çevrim days are buttons that emit `select`; also words the tooltip in the second person. */
  selectable?: boolean
  selected?: string | null
}>()

const emit = defineEmits<{ select: [date: string] }>()

const { t } = useI18n()
const { date } = useFormat()

const WIDE_PX = 760
const DAY_MS = 86_400_000

const rootRef = useTemplateRef<HTMLElement>('root')
const wide = ref(false)
useResizeObserver(rootRef, ([entry]) => {
  wide.value = (entry?.contentRect.width ?? 0) >= WIDE_PX
})

const utc = (day: string) => Date.parse(`${day}T00:00:00Z`)

interface Cell {
  key: string
  day?: CalendarDay
  outside: boolean
  label: string
}

const statusText = (attended: boolean) => {
  if (props.selectable) return t(attended ? 'stats.calendar.youAttended' : 'stats.calendar.youMissed')
  return t(attended ? 'stats.calendar.present' : 'stats.calendar.missed')
}

const weeks = computed<Cell[][]>(() => {
  const from = utc(props.from)
  const to = utc(props.to)
  const byDate = new Map(props.days.map((day) => [day.date, day]))
  // Monday on or before `from`.
  const start = from - ((new Date(from).getUTCDay() + 6) % 7) * DAY_MS
  const result: Cell[][] = []
  for (let week = start; week <= to; week += 7 * DAY_MS) {
    result.push(Array.from({ length: 7 }, (_, index) => {
      const time = week + index * DAY_MS
      const key = new Date(time).toISOString().slice(0, 10)
      const day = byDate.get(key)
      return {
        key,
        day,
        outside: time < from || time > to,
        label: day
          ? day.nets.map((net) => `${date(key)} · ${net.name} · ${statusText(net.attended)}`).join('\n')
          : '',
      }
    }))
  }
  return result
})

const perRow = computed(() => (wide.value ? weeks.value.length : Math.ceil(weeks.value.length / 2)))
const rows = computed(() => {
  const out: Cell[][] = []
  for (let i = 0; i < weeks.value.length; i += perRow.value) {
    out.push(weeks.value.slice(i, i + perRow.value).flat())
  }
  return out
})

const cellClass = (cell: Cell) => {
  if (cell.outside) return 'invisible'
  if (!cell.day) return 'bg-muted'
  return cell.day.attended ? 'bg-primary' : 'border border-muted-foreground'
}

const LEGEND = [
  { key: 'present', class: 'bg-primary' },
  { key: 'missed', class: 'border border-muted-foreground' },
  { key: 'none', class: 'bg-muted' },
] as const
</script>

<template>
  <div ref="root" class="space-y-3">
    <div
      v-for="(cells, row) in rows"
      :key="row"
      class="grid grid-flow-col grid-rows-7 gap-0.5"
      :style="{ gridTemplateColumns: `repeat(${perRow}, minmax(0, 1fr))` }"
    >
      <template v-for="cell in cells" :key="cell.key">
        <Tooltip v-if="cell.day && !cell.outside" :tap="!props.selectable">
          <TooltipTrigger as-child>
            <component
              :is="props.selectable ? 'button' : 'span'"
              :type="props.selectable ? 'button' : undefined"
              :role="props.selectable ? undefined : 'img'"
              tabindex="0"
              :aria-label="cell.label"
              :aria-pressed="props.selectable ? props.selected === cell.key : undefined"
              class="aspect-square w-full rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-foreground"
              :class="cellClass(cell)"
              @click="props.selectable && emit('select', cell.key)"
            />
          </TooltipTrigger>
          <TooltipContent class="whitespace-pre-line">{{ cell.label }}</TooltipContent>
        </Tooltip>
        <span v-else class="aspect-square w-full rounded-sm" :class="cellClass(cell)" aria-hidden="true" />
      </template>
    </div>

    <ul class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <li v-for="item in LEGEND" :key="item.key" class="flex items-center gap-1.5">
        <span class="size-3 rounded-sm" :class="item.class" aria-hidden="true" />
        {{ t(`stats.calendar.${item.key}`) }}
      </li>
    </ul>
  </div>
</template>
