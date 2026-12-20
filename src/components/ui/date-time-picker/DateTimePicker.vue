<script setup lang="ts">
/**
 * Date (and optional time) picker bound to the app UI language, not the browser locale.
 * The value is a local wall-clock string: "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm" (no time zone).
 * Convert it to an ISO instant at the API boundary (see `@/lib/local-date-time`).
 */
import { computed, shallowRef, watch } from 'vue'
import type { HTMLAttributes } from 'vue'
import { useI18n } from 'vue-i18n'
import { CalendarDate, CalendarDateTime, parseDate, parseDateTime } from '@internationalized/date'
import { CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import {
  DatePickerCalendar,
  DatePickerCell,
  DatePickerCellTrigger,
  DatePickerContent,
  DatePickerField,
  DatePickerGrid,
  DatePickerGridBody,
  DatePickerGridHead,
  DatePickerGridRow,
  DatePickerHeadCell,
  DatePickerHeader,
  DatePickerHeading,
  DatePickerInput,
  DatePickerNext,
  DatePickerPrev,
  DatePickerRoot,
  DatePickerTrigger,
  type DateValue,
} from 'reka-ui'
import { cn } from '@/lib/utils'
import { toIntlLocale } from '@/lib/formatters'

const props = withDefaults(defineProps<{
  modelValue?: string
  withTime?: boolean
  id?: string
  disabled?: boolean
  invalid?: boolean
  /** Earliest selectable day, "YYYY-MM-DD". */
  minDate?: string
  /** Latest selectable day, "YYYY-MM-DD". */
  maxDate?: string
  /** Short muted label inside the field, before the value (filter bars). */
  prefix?: string
  /** 0 = Sunday, 1 = Monday. Defaults to the UI language convention. */
  weekStartsOn?: 0 | 1
  class?: HTMLAttributes['class']
}>(), {
  modelValue: '',
  withTime: false,
  id: undefined,
  disabled: false,
  invalid: false,
  minDate: undefined,
  maxDate: undefined,
  prefix: undefined,
  weekStartsOn: undefined,
  class: undefined,
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const { t, locale } = useI18n()

const intlLocale = computed(() => toIntlLocale(locale.value))
const hourCycle = computed<12 | 24>(() => (locale.value === 'tr' ? 24 : 12))
const weekStart = computed<0 | 1>(() => props.weekStartsOn ?? (locale.value === 'tr' ? 1 : 0))

function parseValue(value: string): DateValue | undefined {
  if (!value) return undefined
  try {
    return props.withTime ? parseDateTime(value.slice(0, 16)) : parseDate(value.slice(0, 10))
  } catch {
    return undefined
  }
}

const value = computed<DateValue | undefined>({
  get: () => parseValue(props.modelValue),
  set: (next) => {
    if (!next) {
      emit('update:modelValue', '')
      return
    }
    const text = next.toString()
    emit('update:modelValue', props.withTime ? text.slice(0, 16) : text.slice(0, 10))
  },
})

function nowValue(): DateValue {
  const now = new Date()
  return props.withTime
    ? new CalendarDateTime(now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes())
    : new CalendarDate(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

/*
 * The calendar builds its day cells from the placeholder, time included. Keeping the placeholder
 * on the current value means picking another day keeps the entered time.
 */
const placeholder = shallowRef<DateValue>(value.value ?? nowValue())
watch(value, (next) => {
  if (next) placeholder.value = next
})

function dayBound(value: string | undefined, endOfDay: boolean): DateValue | undefined {
  if (!value) return undefined
  try {
    const day = parseDate(value)
    if (!props.withTime) return day
    return endOfDay
      ? new CalendarDateTime(day.year, day.month, day.day, 23, 59)
      : new CalendarDateTime(day.year, day.month, day.day, 0, 0)
  } catch {
    return undefined
  }
}

const minValue = computed(() => dayBound(props.minDate, false))
const maxValue = computed(() => dayBound(props.maxDate, true))
</script>

<template>
  <DatePickerRoot
    :id="id"
    v-model="value"
    v-model:placeholder="placeholder"
    :min-value="minValue"
    :max-value="maxValue"
    :locale="intlLocale"
    :hour-cycle="hourCycle"
    :granularity="withTime ? 'minute' : 'day'"
    :week-starts-on="weekStart"
    :disabled="disabled"
    close-on-select
    fixed-weeks
    weekday-format="short"
  >
    <DatePickerField
      v-slot="{ segments }"
      data-slot="date-time-picker"
      :aria-label="prefix"
      :aria-invalid="invalid || undefined"
      :class="cn(
        'border-input dark:bg-input/30 flex h-9 w-full min-w-0 items-center rounded-md border bg-transparent pl-3 pr-1 text-base shadow-xs transition-[color,box-shadow] outline-none md:text-sm',
        'focus-within:border-ring focus-within:ring-ring/50 focus-within:ring-[3px]',
        'aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
        'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
        props.class,
      )"
    >
      <span v-if="prefix" class="mr-1.5 shrink-0 text-muted-foreground">{{ prefix }}</span>
      <div class="flex flex-1 items-center tabular-nums">
        <template v-for="item in segments" :key="item.part">
          <DatePickerInput v-if="item.part === 'literal'" :part="item.part" class="text-muted-foreground">
            {{ item.value }}
          </DatePickerInput>
          <DatePickerInput
            v-else
            :part="item.part"
            class="rounded-sm px-px outline-none focus:bg-accent focus:text-accent-foreground data-[placeholder]:text-muted-foreground"
            :class="item.part === 'hour' ? 'ml-2' : ''"
          >
            {{ item.value }}
          </DatePickerInput>
        </template>
      </div>
      <DatePickerTrigger
        :aria-label="t('common.selectDate')"
        class="ml-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground disabled:pointer-events-none"
      >
        <CalendarIcon class="size-4" aria-hidden="true" />
      </DatePickerTrigger>
    </DatePickerField>

    <DatePickerContent
      :side-offset="4"
      align="end"
      class="bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 z-[1000] rounded-md border p-3 shadow-md"
    >
      <DatePickerCalendar v-slot="{ weekDays, grid }">
        <DatePickerHeader class="flex items-center justify-between gap-2">
          <DatePickerPrev
            :aria-label="t('common.previousMonth')"
            class="inline-flex size-8 items-center justify-center rounded-md border border-input bg-transparent outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <ChevronLeft class="size-4" aria-hidden="true" />
          </DatePickerPrev>
          <DatePickerHeading class="text-sm font-medium capitalize" />
          <DatePickerNext
            :aria-label="t('common.nextMonth')"
            class="inline-flex size-8 items-center justify-center rounded-md border border-input bg-transparent outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <ChevronRight class="size-4" aria-hidden="true" />
          </DatePickerNext>
        </DatePickerHeader>

        <DatePickerGrid v-for="month in grid" :key="month.value.toString()" class="mt-3 w-full border-collapse select-none">
          <DatePickerGridHead>
            <DatePickerGridRow class="flex">
              <DatePickerHeadCell v-for="day in weekDays" :key="day" class="w-9 text-xs font-normal text-muted-foreground">
                {{ day }}
              </DatePickerHeadCell>
            </DatePickerGridRow>
          </DatePickerGridHead>
          <DatePickerGridBody>
            <DatePickerGridRow v-for="(weekDates, index) in month.rows" :key="`week-${index}`" class="mt-1 flex w-full">
              <DatePickerCell v-for="weekDate in weekDates" :key="weekDate.toString()" :date="weekDate" class="relative p-0 text-center text-sm">
                <DatePickerCellTrigger
                  :day="weekDate"
                  :month="month.value"
                  class="inline-flex size-9 items-center justify-center rounded-md text-sm font-normal outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[outside-view]:text-muted-foreground/60 data-[today]:font-semibold data-[today]:underline data-[today]:underline-offset-4 data-[selected]:bg-primary data-[selected]:text-primary-foreground data-[selected]:hover:bg-primary data-[disabled]:pointer-events-none data-[disabled]:opacity-40 data-[unavailable]:line-through"
                />
              </DatePickerCell>
            </DatePickerGridRow>
          </DatePickerGridBody>
        </DatePickerGrid>
      </DatePickerCalendar>
    </DatePickerContent>
  </DatePickerRoot>
</template>
