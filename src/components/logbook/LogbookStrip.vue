<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { ChevronRight, Plus } from 'lucide-vue-next'
import StatusDot from '@/components/shared/StatusDot.vue'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { toIntlLocale } from '@/lib/formatters'
import { useAuthStore } from '@/stores/auth'
import type { LogbookSummary } from '@/types/stats-pages'

const props = defineProps<{
  /** The list's current status filter. */
  status: string
  /** Bumped when an entry is saved, deleted or imported. */
  version: number
}>()

const emit = defineEmits<{ add: []; 'update:status': [status: string] }>()

const { t, locale } = useI18n()
const auth = useAuthStore()

const summary = ref<LogbookSummary | null>(null)
const failed = ref(false)

async function load() {
  try {
    summary.value = await api.get<LogbookSummary>('/logbook/summary')
    failed.value = false
  } catch {
    failed.value = true
  }
}

watch(() => props.version, load, { immediate: true })

const lastMonthName = computed(() => {
  const now = new Date()
  return new Intl.DateTimeFormat(toIntlLocale(locale.value), { month: 'long', timeZone: 'UTC' })
    .format(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1))
})

const places = computed(() => {
  const s = summary.value
  if (!s) return ''
  if (s.provinces && s.countries) return t('stats.logbook.placesValue', { p: s.provinces, c: s.countries })
  if (s.provinces) return t('stats.logbook.provincesValue', { p: s.provinces })
  if (s.countries) return t('stats.logbook.countriesValue', { c: s.countries })
  return ''
})

const placesNote = computed(() => {
  const names = summary.value?.newProvincesThisMonth ?? []
  if (!names.length) return t('stats.logbook.basis')
  const rest = names.length - 2
  return t('stats.logbook.newThisMonth', { names: names.slice(0, 2).join(', ') + (rest > 0 ? ` +${rest}` : '') })
})

const ownMap = computed(() => {
  const id = auth.user?.operator?.id
  return id && summary.value?.provinces ? { path: `/operators/${id}`, query: { layer: 'qso' }, hash: '#map' } : null
})
</script>

<template>
  <div v-if="!failed" class="grid gap-3 sm:grid-cols-3">
    <template v-if="!summary">
      <Skeleton v-for="i in 3" :key="i" class="h-32 rounded-lg" />
    </template>
    <template v-else>
      <Card as="section" class="items-start gap-1">
        <h2 class="text-sm text-muted-foreground">{{ t('stats.logbook.thisMonth') }}</h2>
        <p class="text-2xl font-bold tabular-nums">{{ summary.thisMonth }}</p>
        <p class="text-xs text-muted-foreground">{{ t('stats.logbook.lastMonth', { month: lastMonthName, n: summary.lastMonth }) }}</p>
        <Button size="sm" class="mt-auto" @click="emit('add')">
          <Plus class="size-4" />
          {{ t('stats.logbook.add') }}
        </Button>
      </Card>

      <Card as="section" class="items-start gap-1">
        <h2 class="text-sm text-muted-foreground">{{ t('stats.logbook.pending') }}</h2>
        <p class="text-2xl font-bold tabular-nums">{{ summary.pending }}</p>
        <template v-if="summary.pending > 0">
          <StatusDot tone="warning" class="whitespace-normal">{{ t('stats.logbook.pendingHint') }}</StatusDot>
          <Button
            variant="outline"
            size="sm"
            class="mt-auto"
            @click="emit('update:status', props.status === 'UNCONFIRMED' ? '' : 'UNCONFIRMED')"
          >
            {{ props.status === 'UNCONFIRMED' ? t('stats.logbook.showAll') : t('stats.logbook.list') }}
            <ChevronRight class="size-4" />
          </Button>
        </template>
      </Card>

      <Card v-if="places" as="section" class="items-start gap-1">
        <h2 class="text-sm text-muted-foreground">{{ t('stats.logbook.places') }}</h2>
        <p class="text-2xl font-bold tabular-nums">{{ places }}</p>
        <p class="text-xs text-muted-foreground">{{ placesNote }}</p>
        <Button v-if="ownMap" as-child variant="outline" size="sm" class="mt-auto">
          <RouterLink :to="ownMap">
            {{ t('stats.logbook.showOnMap') }}
            <ChevronRight class="size-4" />
          </RouterLink>
        </Button>
      </Card>
    </template>
  </div>
</template>
