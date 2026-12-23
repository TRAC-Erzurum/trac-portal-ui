<script setup lang="ts">
import { EmptyState, SectionHeader } from '@/components/shared'
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { ChevronRight, Siren } from 'lucide-vue-next'
import CreateObservationSheet from '@/components/disasters/CreateObservationSheet.vue'
import DashboardDisasterCard from '@/components/disasters/DashboardDisasterCard.vue'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import type { DisasterListResponse, DisasterWithStats, ObservationType } from '@/types/disaster'

const { t } = useI18n()

const disasters = ref<DisasterWithStats[]>([])
const isLoading = ref(true)
const showCreateSheet = ref(false)
const selectedDisasterId = ref<string | null>(null)
const createObservationType = ref<ObservationType | undefined>(undefined)

const loadFailed = ref(false)

async function fetchActiveDisasters() {
  isLoading.value = true
  loadFailed.value = false
  try {
    const response = await api.get<DisasterListResponse>('/disaster?status=active&limit=6')
    disasters.value = (response.data ?? []) as DisasterWithStats[]
  } catch {
    disasters.value = []
    loadFailed.value = true
  } finally {
    isLoading.value = false
  }
}

function openCreateObservation(disasterId: string, type: ObservationType) {
  selectedDisasterId.value = disasterId
  createObservationType.value = type
  showCreateSheet.value = true
}

function handleObservationCreated() {
  void fetchActiveDisasters()
}

onMounted(() => {
  void fetchActiveDisasters()
})
</script>

<template>
  <section
    v-if="isLoading || loadFailed || disasters.length > 0"
    aria-labelledby="dashboard-active-disasters-heading"
    class="rounded-lg border bg-background overflow-hidden"
  >
    <div class="px-3 py-2 border-b flex items-center justify-between gap-2">
      <SectionHeader
        as="h2"
        size="sm"
        heading-id="dashboard-active-disasters-heading"
        :icon="Siren"
        :title="t('disaster.activeDisastersTitle')"
        class="mb-0 min-w-0"
      />
      <RouterLink to="/disasters" class="shrink-0">
        <Button variant="outline" size="sm" class="gap-1.5">
          {{ t('inventory.viewAll') }}
          <ChevronRight class="size-4" aria-hidden="true" />
        </Button>
      </RouterLink>
    </div>

    <div class="p-3">
      <div v-if="isLoading" class="space-y-3">
        <Skeleton v-for="i in 3" :key="i" class="h-40 w-full rounded-lg" />
      </div>

      <EmptyState v-else-if="loadFailed" compact variant="error" @retry="fetchActiveDisasters" />

      <div v-else class="space-y-3">
        <DashboardDisasterCard
          v-for="disaster in disasters"
          :key="disaster.id"
          :disaster="disaster"
          @add-observation="openCreateObservation"
        />
      </div>
    </div>

    <CreateObservationSheet
      v-if="selectedDisasterId"
      v-model:open="showCreateSheet"
      :disaster-id="selectedDisasterId"
      :initial-type="createObservationType"
      @created="handleObservationCreated"
    />
  </section>
</template>
