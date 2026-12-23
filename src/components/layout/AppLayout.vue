<script setup lang="ts">
import { IconButton } from '@/components/shared'
import { computed, onMounted, provide, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ArrowLeft, ClipboardList } from 'lucide-vue-next'
import AppFooter from './AppFooter.vue'
import Breadcrumb from './Breadcrumb.vue'
import BottomNav from './BottomNav.vue'
import MobileMenuPanel from './MobileMenuPanel.vue'
import PendingApprovalBanner from './PendingApprovalBanner.vue'
import Sidebar from './Sidebar.vue'
import UserMenu from './UserMenu.vue'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/lib/api'

const props = defineProps<{
  /** Page title. Falls back to `t(route.meta.titleKey)`; the `#title` slot overrides both. */
  title?: string
  /** Current-page label in the breadcrumb (detail routes only). */
  breadcrumbLabel?: string
}>()

const sidebarCollapsed = ref(false)
const logoLoaded = ref(false)
const authStore = useAuthStore()
const showPendingBanner = computed(() => authStore.isGuest && authStore.hasOperator)
const pendingRequestsCount = ref(0)
const { t } = useI18n()
const router = useRouter()
const route = useRoute()

const pageTitle = computed(
  () => props.title || (route.meta.titleKey ? t(route.meta.titleKey) : '')
)

const showRequestsButton = computed(
  () => authStore.canManageRequestQueues && pendingRequestsCount.value > 0
)

/** Parent route of a detail page (D37), the fallback target of the narrow-screen back button. */
const parentRoute = computed(() => {
  const name = route.meta.parent
  const record = name ? router.getRoutes().find((r) => r.name === name) : undefined
  if (!name || !record) return null
  const params = record.path.includes(':') ? route.params : {}
  return router.resolve({ name, params }).fullPath
})

/** Back in history when the previous entry is inside the app, else to the parent route. */
const goBack = () => {
  const previous = window.history.state?.back
  if (typeof previous === 'string' && previous.startsWith('/')) {
    router.back()
  } else if (parentRoute.value) {
    router.push(parentRoute.value)
  }
}

const fetchPendingRequestsCount = async () => {
  if (!authStore.canManageRequestQueues) return
  try {
    const data = await api.get<{ total: number }>('/auth/admin/pending-requests/count')
    pendingRequestsCount.value = data.total
  } catch {
    pendingRequestsCount.value = 0
  }
}

const goToRequests = () => {
  router.push('/admin/requests')
}

onMounted(fetchPendingRequestsCount)
router.afterEach(() => {
  if (authStore.canManageRequestQueues) fetchPendingRequestsCount()
})
provide('refreshPendingRequestsCount', fetchPendingRequestsCount)
</script>

<template>
  <div class="min-h-screen flex flex-col bg-background relative overflow-hidden">
    <img v-show="logoLoaded" src="/logo-s.svg" alt="" aria-hidden="true" @load="logoLoaded = true"
      @error="logoLoaded = false"
      class="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80vh] h-[80vh] object-contain opacity-[0.03] pointer-events-none select-none" />

    <Sidebar v-model:collapsed="sidebarCollapsed" />

    <div :class="[
      'relative flex flex-col flex-1 min-h-0 transition-all duration-300',
      sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-64'
    ]">
      <PendingApprovalBanner v-if="showPendingBanner" />
      <header
        :class="[
          'fixed top-0 right-0 z-20 flex items-center justify-between gap-4 px-6 bg-background border-b h-14.25 lg:h-16.25',
          sidebarCollapsed ? 'left-0 lg:left-16' : 'left-0 lg:left-64'
        ]"
        style="line-height: 1"
      >
        <div class="flex items-center gap-3 min-w-0 flex-1">
          <IconButton
            v-if="parentRoute"
            :label="t('common.back')"
            size="icon-sm"
            class="lg:hidden"
            @click="goBack"
          >
            <ArrowLeft class="size-4" />
          </IconButton>
          <div class="min-w-0 flex-1">
            <h1 class="text-lg font-bold truncate lg:text-3xl">
              <slot name="title">{{ pageTitle }}</slot>
            </h1>
          </div>
        </div>
        <div class="hidden lg:flex items-center gap-2 flex-shrink-0">
          <Button v-if="showRequestsButton" variant="outline" size="sm"
            class="border-warning/50 bg-warning/5 hover:bg-warning/10 text-warning-strong gap-1.5"
            @click="goToRequests">
            <ClipboardList class="size-4" />
            <span>{{ t('admin.pendingRequests') }}</span>
            <span class="tabular-nums">({{ pendingRequestsCount }})</span>
          </Button>
          <UserMenu />
        </div>
      </header>

      <main
        class="relative flex flex-col flex-1 min-h-0 overflow-y-auto pt-14.25 lg:pt-16.25 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] lg:pb-0"
      >
        <div class="px-6 lg:px-8 pt-5 flex-1 flex flex-col min-h-0">
          <Breadcrumb :current-label="breadcrumbLabel" class="mb-4 flex-shrink-0" />

          <div class="flex-1 min-h-0">
            <slot />
          </div>

          <AppFooter class="mt-6 pt-4 pb-1 flex-shrink-0" />
        </div>
      </main>
    </div>

    <MobileMenuPanel :pending-requests-count="pendingRequestsCount" />
    <BottomNav :menu-badge="showRequestsButton" />
  </div>
</template>
