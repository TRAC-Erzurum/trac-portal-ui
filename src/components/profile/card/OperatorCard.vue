<!-- The "Operatör kartı" tab (root issue #190, D140–D145). A card with no data is not rendered (D163). -->
<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import EmptyState from '@/components/shared/EmptyState.vue'
import SectionHeader from '@/components/shared/SectionHeader.vue'
import ActivityCard from './ActivityCard.vue'
import AwardsCard from './AwardsCard.vue'
import CalendarCard from './CalendarCard.vue'
import GoalsCard from './GoalsCard.vue'
import MapCard from './MapCard.vue'
import RecordsCard from './RecordsCard.vue'
import { useAuthStore } from '@/stores/auth'
import type { ProfileStats } from '@/types/profile-stats'

const props = defineProps<{
  stats: ProfileStats | null
  failed: boolean
  /** The operator has an approved branch membership. */
  hasMembership: boolean
}>()

const emit = defineEmits<{ retry: [] }>()

const { t } = useI18n()
const authStore = useAuthStore()

const isGuest = computed(() => !authStore.hasRole('volunteer'))
const canOpenNets = computed(() => !isGuest.value)

/** A guest who cannot have any çevrim data yet gets an explanation instead of the calendar. */
const guestWithoutData = computed(() =>
  isGuest.value
  && !!props.stats?.isOwn
  && !props.stats.calendar
  && !props.hasMembership
  && props.stats.records.totalParticipations === 0,
)

const calendarRef = useTemplateRef<HTMLElement>('calendar')
const showCalendar = () => calendarRef.value?.scrollIntoView({ block: 'nearest' })
</script>

<template>
  <div v-if="props.failed">
    <EmptyState compact variant="error" @retry="emit('retry')" />
  </div>
  <div v-else-if="!props.stats" class="space-y-4">
    <Skeleton v-for="i in 3" :key="i" class="h-40 w-full rounded-lg" />
  </div>
  <div v-else class="space-y-4">
    <Card v-if="guestWithoutData" as="section">
      <SectionHeader :title="t('stats.calendar.titleGuest')" class="mb-0" />
      <p class="text-sm text-muted-foreground">{{ t('stats.calendar.guest') }}</p>
    </Card>
    <div v-else-if="props.stats.calendar" ref="calendar" class="scroll-mt-28">
      <CalendarCard :calendar="props.stats.calendar" :is-own="props.stats.isOwn" :can-open-nets="canOpenNets" />
    </div>

    <MapCard :stats="props.stats" />

    <div class="grid gap-4 lg:grid-cols-2 lg:items-start">
      <div class="min-w-0 space-y-4 empty:hidden">
        <GoalsCard
          v-if="props.stats.isOwn && props.stats.goals?.length"
          :goals="props.stats.goals"
          :is-guest="isGuest"
        />
        <ActivityCard
          v-if="!guestWithoutData"
          :activity="props.stats.activity"
          :is-own="props.stats.isOwn"
          :can-open-nets="canOpenNets"
        />
        <AwardsCard v-if="!props.stats.isOwn" :awards="props.stats.awards" />
      </div>
      <div class="min-w-0 empty:hidden">
        <RecordsCard
          v-if="!guestWithoutData"
          :records="props.stats.records"
          :is-own="props.stats.isOwn"
          :can-open-nets="canOpenNets"
          :has-calendar="!!props.stats.calendar"
          @show-calendar="showCalendar"
        />
      </div>
    </div>
  </div>
</template>
