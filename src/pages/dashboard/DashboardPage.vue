<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import AppLayout from '@/components/layout/AppLayout.vue'
import DashboardAprs from '@/components/dashboard/DashboardAprs.vue'
import DashboardActiveDisasters from '@/components/dashboard/DashboardActiveDisasters.vue'
import DashboardBranchFrequencies from '@/components/dashboard/DashboardBranchFrequencies.vue'
import DashboardGuestApply from '@/components/dashboard/DashboardGuestApply.vue'
import DashboardLastNet from '@/components/dashboard/DashboardLastNet.vue'
import DashboardNet from '@/components/dashboard/DashboardNet.vue'
import DashboardProgress from '@/components/dashboard/DashboardProgress.vue'
import DashboardQuickActions from '@/components/dashboard/DashboardQuickActions.vue'
import DashboardTasks from '@/components/dashboard/DashboardTasks.vue'
import type { DashboardMapMarker } from '@/components/dashboard/DashboardMap.vue'
import CreateNetSheet from '@/components/nets/CreateNetSheet.vue'
import { useBalancedColumns } from '@/composables/useBalancedColumns'
import { useDashboardOperations } from '@/composables/useDashboardOperations'
import { useAuthStore } from '@/stores/auth'
import { useBranchStore } from '@/stores/branch'

const { t } = useI18n()
const authStore = useAuthStore()
const branchStore = useBranchStore()

// Role and state rules: #191 D179.
const showNetBlock = computed(() => authStore.hasRole('volunteer'))
const { data, isLoading, loadFailed, clockOffset, refresh } = useDashboardOperations(() => showNetBlock.value)

const hasActiveDisaster = ref(false)
const deviceMarkers = ref<DashboardMapMarker[]>([])
const netMapShown = ref(false)

const showCreateNet = ref(false)
const createNetMode = ref<'today' | 'scheduled'>('today')
function openCreateNet(mode: 'today' | 'scheduled') {
  createNetMode.value = mode
  showCreateNet.value = true
}

const board = useTemplateRef<HTMLElement>('board')
useBalancedColumns(board)
/** A card's place on the board; a card that renders nothing takes none. */
const CARD = 'flex min-w-0 flex-col empty:hidden *:flex-1 lg:min-h-max'

onMounted(() => {
  void branchStore.fetchUserBranches()
})
</script>

<template>
  <AppLayout :title="t('nav.dashboard')">
    <div class="max-w-6xl space-y-4 lg:space-y-6">
      <DashboardActiveDisasters v-if="authStore.hasOperator" @active="hasActiveDisaster = $event" />

      <DashboardNet
        v-if="showNetBlock"
        :data="data"
        :is-loading="isLoading"
        :load-failed="loadFailed"
        :clock-offset="clockOffset"
        :hide-map="hasActiveDisaster"
        :device-markers="deviceMarkers"
        @map="netMapShown = $event"
        @refresh="refresh"
        @create-net="openCreateNet"
      />
      <DashboardGuestApply v-else-if="authStore.isGuest && authStore.hasOperator" />

      <DashboardQuickActions :has-featured-net="!!data?.featured" @create-net="openCreateNet('today')" />

      <!-- One column in DOM order; wide screens: two balanced columns (useBalancedColumns). -->
      <div
        ref="board"
        class="flex flex-col gap-4 lg:grid lg:auto-rows-[1px] lg:grid-cols-[3fr_2fr] lg:gap-x-6 lg:gap-y-0"
      >
        <div :class="CARD">
          <DashboardTasks />
        </div>
        <div v-if="authStore.hasOperator && authStore.hasRole('volunteer')" :class="CARD">
          <DashboardAprs :hide-map="netMapShown" @markers="deviceMarkers = $event" />
        </div>
        <div :class="CARD">
          <DashboardProgress />
        </div>
        <div :class="CARD">
          <DashboardLastNet />
        </div>
        <div :class="CARD">
          <DashboardBranchFrequencies />
        </div>
      </div>
    </div>

    <CreateNetSheet
      v-if="authStore.hasRole('member')"
      v-model:open="showCreateNet"
      :initial-mode="createNetMode"
      @created="refresh"
    />
  </AppLayout>
</template>
