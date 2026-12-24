<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ChevronRight } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import ParticipationCalendar from '@/components/shared/ParticipationCalendar.vue'
import SectionHeader from '@/components/shared/SectionHeader.vue'
import CardRow from './CardRow.vue'
import { useFormat } from '@/composables/useFormat'
import type { ParticipationCalendarData } from '@/types/profile-stats'

const props = defineProps<{
  calendar: ParticipationCalendarData
  isOwn: boolean
  /** Viewer may open çevrim pages and the own Çevrimler tab. */
  canOpenNets: boolean
}>()

const { t } = useI18n()
const { date } = useFormat()

const selected = ref<string | null>(null)
const selectedDay = computed(() => props.calendar.days.find((day) => day.date === selected.value))

const sentence = computed(() => {
  const { total, attended, attendedAll, previousAttended } = props.calendar
  if (!props.isOwn) return t('stats.calendar.other', { n: attendedAll })
  if (total === 0) return t('stats.calendar.ownOutside', { n: attendedAll })
  if (previousAttended === null) return t('stats.calendar.ownPlain', { total, attended })
  const diff = attended - previousAttended
  const key = diff > 0 ? 'ownMore' : diff < 0 ? 'ownLess' : 'ownSame'
  return t(`stats.calendar.${key}`, { total, attended, diff: Math.abs(diff) })
})
</script>

<template>
  <Card as="section">
    <SectionHeader :title="t('stats.calendar.title')" class="mb-0">
      <template v-if="props.isOwn && props.canOpenNets" #actions>
        <Button as-child variant="outline" size="sm">
          <RouterLink :to="{ query: { tab: 'nets' } }">
            {{ t('stats.calendar.action') }}
            <ChevronRight class="size-4" aria-hidden="true" />
          </RouterLink>
        </Button>
      </template>
    </SectionHeader>
    <p class="text-sm">{{ sentence }}</p>
    <ParticipationCalendar
      :from="props.calendar.from"
      :to="props.calendar.to"
      :days="props.calendar.days"
      :selectable="props.isOwn"
      :selected="selected"
      @select="selected = $event"
    />
    <ul v-if="selectedDay" aria-live="polite" class="border-t pt-3">
      <CardRow
        v-for="net in selectedDay.nets"
        :key="net.id"
        :value="net.name"
        :sub="`${date(selectedDay.date)} · ${t(net.attended ? 'stats.calendar.youAttended' : 'stats.calendar.youMissed')}`"
      >
        <Button v-if="props.canOpenNets" as-child variant="outline" size="sm">
          <RouterLink :to="`/nets/${net.id}`">
            {{ t('stats.openNet') }}
            <ChevronRight class="size-4" aria-hidden="true" />
          </RouterLink>
        </Button>
      </CardRow>
    </ul>
  </Card>
</template>
