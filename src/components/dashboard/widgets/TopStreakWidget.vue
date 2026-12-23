<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import StatCard from '../StatCard.vue'
import { EmptyState } from '@/components/shared'
import { api } from '@/lib/api'
import { buildStatsQuery, defaultStatsScope, type StatsScope } from '@/composables/useStatsScope'

interface Entry {
  rank: number
  callSign: string
  operatorId: string | null
  value: number
}

const props = withDefaults(defineProps<{ scope?: StatsScope; branchId?: string | null }>(), {
  scope: defaultStatsScope,
  branchId: null,
})
const { t } = useI18n()

const data = ref<Entry[]>([])
const loading = ref(true)
const error = ref(false)

const fetchData = async () => {
  if (props.scope === 'branch' && !props.branchId) {
    data.value = []
    loading.value = false
    return
  }
  try {
    loading.value = true
    error.value = false
    const query = buildStatsQuery(props.scope, props.branchId)
    data.value = await api.get<Entry[]>(`/insights/stats/top-streak?${query}`)
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

onMounted(fetchData)
watch([() => props.scope, () => props.branchId], fetchData)
</script>

<template>
  <StatCard
    v-if="branchId"
    :title="t('dashboard.stats.topStreak')"
    :loading="loading"
    :error="error"
    @retry="fetchData"
  >
    <template v-if="data.length">
      <div class="space-y-1">
        <component
          :is="entry.operatorId ? RouterLink : 'div'"
          v-for="entry in data"
          :key="entry.operatorId ?? entry.callSign"
          :to="entry.operatorId ? `/operators/${entry.operatorId}` : undefined"
          class="flex w-full items-center gap-2 p-2 -mx-2 rounded-lg hover:bg-muted/30 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span class="w-5 font-bold text-muted-foreground">{{ entry.rank }}.</span>
          <span class="flex-1 font-medium truncate">{{ entry.callSign }}</span>
          <span class="text-muted-foreground">{{ entry.value }}</span>
        </component>
      </div>
    </template>
    <EmptyState v-else-if="!loading && !error" compact :message="t('dashboard.noStats')" />
  </StatCard>
</template>
