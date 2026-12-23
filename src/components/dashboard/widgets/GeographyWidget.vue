<script setup lang="ts">
import { defineAsyncComponent, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import StatCard from '../StatCard.vue'
import { api } from '@/lib/api'
import { buildStatsQuery, defaultStatsScope, type StatsScope } from '@/composables/useStatsScope'
import SegmentedControl from '@/components/shared/SegmentedControl.vue'

type GeographyCountMode = 'total' | 'unique'

interface Data {
  countries: { country: string; count: number; iso2?: string }[]
  cities: { city: string; count: number; lat?: number; lng?: number }[]
  districts: { city: string; district: string; count: number }[]
}

const DashboardGeographyMap = defineAsyncComponent(
  () => import('./DashboardGeographyMap.vue')
)

const props = withDefaults(defineProps<{ scope?: StatsScope; branchId?: string | null }>(), {
  scope: defaultStatsScope,
  branchId: null,
})

const { t } = useI18n()
const data = ref<Data | null>(null)
const loading = ref(true)
const error = ref(false)
const countMode = ref<GeographyCountMode>('unique')

const fetchData = async () => {
  try {
    loading.value = true
    error.value = false
    const query = buildStatsQuery(props.scope, props.branchId, { mode: countMode.value })
    data.value = await api.get<Data>(`/insights/stats/geography?${query}`)
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

onMounted(fetchData)
watch(countMode, fetchData)
watch([() => props.scope, () => props.branchId], fetchData)
</script>

<template>
  <StatCard
    :title="t('dashboard.stats.geography')"
    :loading="loading"
    :error="error"
    @retry="fetchData"
  >
    <template #actions>
      <SegmentedControl
        v-model="countMode"
        :options="[
          { value: 'unique', label: t('dashboard.stats.geographyUniqueParticipation') },
          { value: 'total', label: t('dashboard.stats.geographyTotalParticipation') },
        ]"
        :aria-label="t('dashboard.geographyCountGroup')"
        class="h-8 w-auto"
      />
    </template>
    <template v-if="data">
      <p
        v-if="(data.countries?.length ?? 0) === 0 && (data.cities?.length ?? 0) === 0 && (data.districts?.length ?? 0) === 0"
        class="text-sm text-muted-foreground mb-4"
      >
        {{ t('dashboard.noStats') }}
      </p>

      <Suspense>
        <DashboardGeographyMap :data="data" :mode="countMode" />
        <template #fallback>
          <div
            class="rounded-lg border w-full min-h-90 flex items-center justify-center bg-muted/30 text-sm text-muted-foreground"
          >
            {{ t('netDetail.mapLoading') }}
          </div>
        </template>
      </Suspense>
    </template>
  </StatCard>
</template>
