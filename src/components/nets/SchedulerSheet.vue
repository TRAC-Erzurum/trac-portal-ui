<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { CalendarRange } from 'lucide-vue-next'
import { type ActionMenuItem, DetailSheet, EmptyState, type ListRowField } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useFormat } from '@/composables'
import { api } from '@/lib/api'

/**
 * Sheet of one net plan: its details, the planned nets of an active plan and the plan actions
 * in the footer.
 */
interface Props {
  schedulerId: string
  title: string
  description?: string
  fields: ListRowField[]
  /** Only active plans have planned nets */
  showPlanned: boolean
  endDate?: string | null
  actions: ActionMenuItem[]
}

const props = withDefaults(defineProps<Props>(), { description: undefined, endDate: null })
const open = defineModel<boolean>('open', { required: true })

const { t } = useI18n()
const { date, dateTime } = useFormat()

interface UpcomingNet {
  date: string
  scheduledAt: string
  name: string
}

const DISPLAY_LIMIT = 5
const FETCH_LIMIT = 6

const upcomingNets = ref<UpcomingNet[]>([])
const isLoading = ref(false)

async function loadUpcomingNets() {
  isLoading.value = true
  try {
    const list = await api.get<UpcomingNet[]>(
      `/net-schedulers/${props.schedulerId}/upcoming-nets?limit=${FETCH_LIMIT}`,
    )
    upcomingNets.value = list ?? []
  } catch {
    upcomingNets.value = []
  } finally {
    isLoading.value = false
  }
}

watch(open, (isOpen) => {
  if (isOpen && props.showPlanned) loadUpcomingNets()
})

const displayedNets = computed(() => upcomingNets.value.slice(0, DISPLAY_LIMIT))
const hasMore = computed(() => upcomingNets.value.length >= FETCH_LIMIT)
const endDateLabel = computed(() => (props.endDate ? date(props.endDate) : ''))
const lastListedDateLabel = computed(() => {
  const last = displayedNets.value[displayedNets.value.length - 1]
  return last ? date(last.date) : ''
})

function run(action: ActionMenuItem) {
  open.value = false
  action.onSelect()
}
</script>

<template>
  <DetailSheet v-model:open="open" :title="title" :description="description" size="sm">
    <dl class="grid grid-cols-2 gap-3">
      <div v-for="field in fields" :key="field.label" class="min-w-0">
        <dt class="text-3xs tracking-wide text-muted-foreground uppercase">{{ field.label }}</dt>
        <dd class="text-sm">{{ field.value }}</dd>
      </div>
    </dl>

    <section v-if="showPlanned" class="space-y-2">
      <h3 class="text-sm font-semibold">{{ t('scheduler.plannedNets') }}</h3>
      <div v-if="isLoading" class="space-y-2">
        <Skeleton v-for="n in 3" :key="n" class="h-16 rounded-lg" />
      </div>
      <template v-else>
        <EmptyState
          v-if="displayedNets.length === 0"
          compact
          :message="endDateLabel ? t('scheduler.endsOnNoMoreNets', { date: endDateLabel }) : t('common.noResults')"
        />
        <div v-else class="space-y-2">
          <div
            v-for="item in displayedNets"
            :key="item.date"
            class="flex w-full flex-col gap-1 rounded-lg border bg-background p-4 text-left"
          >
            <p class="truncate font-semibold">{{ item.name }}</p>
            <p class="flex items-center gap-1 text-sm text-muted-foreground">
              <CalendarRange class="size-3.5 shrink-0" aria-hidden="true" />
              {{ dateTime(item.scheduledAt) }}
            </p>
          </div>
        </div>
        <div
          v-if="hasMore"
          class="flex w-full items-center justify-center rounded-lg border border-dashed bg-background py-3 text-muted-foreground/60"
          :aria-label="t('scheduler.plannedNetsMoreHint')"
        >
          <span class="text-lg tracking-widest" aria-hidden="true">⋯</span>
        </div>
        <p v-if="endDateLabel && lastListedDateLabel && !hasMore" class="text-sm text-muted-foreground">
          {{ t('scheduler.lastNetOn', { date: lastListedDateLabel }) }}
        </p>
      </template>
    </section>

    <template #footer>
      <Button
        v-for="action in actions"
        :key="action.key"
        :variant="action.destructive ? 'destructive' : 'outline'"
        @click="run(action)"
      >
        <component :is="action.icon" v-if="action.icon" class="size-4" />
        {{ action.label }}
      </Button>
    </template>
  </DetailSheet>
</template>
