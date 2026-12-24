<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { BarChart3, Radio, TrendingUp, Users } from 'lucide-vue-next'
import DashboardWidget from './DashboardWidget.vue'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import EmptyState from '@/components/shared/EmptyState.vue'

interface PersonalStats {
  attendedNets: number
  managedNets: number
  streak: number
}

interface PersonalStatsBranchAware {
  branch: PersonalStats
  global: PersonalStats
}

const { t } = useI18n()
const authStore = useAuthStore()

const isLoading = ref(true)
const stats = ref<PersonalStats>({ attendedNets: 0, managedNets: 0, streak: 0 })

const loadFailed = ref(false)

async function fetchStats() {
  isLoading.value = true
  loadFailed.value = false
  try {
    const data = await api.get<PersonalStats | PersonalStatsBranchAware>('/dashboard/nets/personal')
    stats.value = 'global' in data ? data.global : data
  } catch (e) {
    console.error('Failed to fetch personal stats:', e)
    loadFailed.value = true
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  void fetchStats()
})
</script>

<template>
  <DashboardWidget :icon="BarChart3" :title="t('dashboard.yourStats')"
    :action="authStore.user?.operator?.id
      ? { to: `/operators/${authStore.user.operator.id}`, text: t('stats.tab.card') }
      : undefined">
    <div class="h-full flex items-center p-3">
      <div v-if="isLoading" class="w-full grid grid-cols-3 gap-2 sm:gap-3">
        <div v-for="i in 3" :key="i" class="p-3 rounded-lg border bg-background space-y-2">
          <Skeleton class="h-7 w-10 mx-auto" />
          <Skeleton class="h-3 w-14 mx-auto" />
        </div>
      </div>
      <EmptyState v-else-if="loadFailed" compact variant="error" class="w-full" @retry="fetchStats" />
      <div v-else class="w-full grid grid-cols-3 gap-2 sm:gap-3">
        <div class="p-3 rounded-lg border bg-background text-center">
          <div class="flex items-center justify-center gap-1 text-xl font-bold">
            <Users class="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
            {{ stats.attendedNets }}
          </div>
          <p class="text-xs text-muted-foreground mt-1">{{ t('dashboard.attendedNetsLabel') }}</p>
        </div>
        <div class="p-3 rounded-lg border bg-background text-center">
          <div class="flex items-center justify-center gap-1 text-xl font-bold">
            <Radio class="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
            {{ stats.managedNets }}
          </div>
          <p class="text-xs text-muted-foreground mt-1">{{ t('dashboard.managedNetsLabel') }}</p>
        </div>
        <div class="p-3 rounded-lg border bg-background text-center">
          <div class="flex items-center justify-center gap-1 text-xl font-bold">
            <TrendingUp class="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
            {{ stats.streak }}
          </div>
          <p class="text-xs text-muted-foreground mt-1">{{ t('dashboard.streak') }}</p>
        </div>
      </div>
    </div>
  </DashboardWidget>
</template>
