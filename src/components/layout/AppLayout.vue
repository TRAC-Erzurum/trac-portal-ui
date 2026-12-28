<script setup lang="ts">
import { IconButton } from '@/components/shared'
import { computed, onMounted, onUnmounted, provide, ref, useSlots, useTemplateRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useIntersectionObserver, useLocalStorage, useMediaQuery } from '@vueuse/core'
import { ChevronLeft, ClipboardList, PanelLeft, PanelLeftClose, Satellite } from 'lucide-vue-next'
import AppFooter from './AppFooter.vue'
import Breadcrumb from './Breadcrumb.vue'
import BottomNav from './BottomNav.vue'
import CommandPalette from './CommandPalette.vue'
import MobileMenuPanel from './MobileMenuPanel.vue'
import PendingApprovalBanner from './PendingApprovalBanner.vue'
import Sidebar from './Sidebar.vue'
import { Button } from '@/components/ui/button'
import StatusBadge from '@/components/shared/StatusBadge.vue'
import { useAuthStore } from '@/stores/auth'
import { useAprsSettings } from '@/composables'
import { api } from '@/lib/api'

const props = defineProps<{
  /** Page title. Falls back to `t(route.meta.titleKey)`; the `#title` slot overrides both. */
  title?: string
  /** Current-page label in the breadcrumb (detail routes only). */
  breadcrumbLabel?: string
  /**
   * The page fills the canvas (map): no content padding, footer, large title or compact bar,
   * and the `<h1>` is for screen readers only.
   */
  fullBleed?: boolean
}>()

defineSlots<{
  default?: () => unknown
  /** Replaces the text of the `<h1>` (status, badges). */
  title?: () => unknown
  /** Page-level actions, beside the title. Not rendered with `fullBleed`. */
  actions?: () => unknown
}>()

const slots = useSlots()
const sidebarCollapsed = useLocalStorage('trac-sidebar-collapsed', false)
const logoLoaded = ref(false)
const authStore = useAuthStore()
const showPendingBanner = computed(
  () => authStore.isGuest && !!authStore.user?.branchMemberships?.some((m) => m.status === 'pending')
)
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

const { missing: aprsMissing, refresh: refreshAprsSettings } = useAprsSettings()

/** Matches the Tailwind `lg` breakpoint, where navigation switches. */
const isWide = useMediaQuery('(min-width: 64rem)')
const isDetail = computed(() => Boolean(route.meta.parent))

/** Narrow list pages: the compact bar appears once the large title scrolls out. */
const mainRef = useTemplateRef<HTMLElement>('mainRef')
const titleRef = useTemplateRef<HTMLElement>('titleRef')
const titleVisible = ref(true)
useIntersectionObserver(
  titleRef,
  (entries) => {
    const latest = entries[entries.length - 1]
    if (latest) titleVisible.value = latest.isIntersecting
  },
  { root: mainRef }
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
onMounted(refreshAprsSettings)
// Query-only navigations (filters, tabs) cannot change the count.
const removeAfterEach = router.afterEach((to, from) => {
  if (to.path === from.path) return
  fetchPendingRequestsCount()
  refreshAprsSettings()
})
onUnmounted(removeAfterEach)
provide('refreshPendingRequestsCount', fetchPendingRequestsCount)
</script>

<template>
  <div class="h-dvh flex flex-col bg-background lg:bg-sidebar relative overflow-hidden">
    <Sidebar v-model:collapsed="sidebarCollapsed" />

    <div :class="[
      'relative flex flex-col flex-1 min-h-0 transition-all duration-300 motion-reduce:transition-none lg:py-2 lg:pr-2',
      sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-64'
    ]">
      <!-- Canvas: the whole screen below `lg`, an inset box from `lg` up. -->
      <div class="relative flex flex-col flex-1 min-h-0 overflow-hidden bg-background lg:border lg:rounded-lg">
        <img v-show="logoLoaded" src="/logo-s.svg" alt="" aria-hidden="true" @load="logoLoaded = true"
          @error="logoLoaded = false"
          class="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80vh] h-[80vh] object-contain opacity-[0.03] pointer-events-none select-none" />

        <main id="app-main" ref="mainRef" class="relative flex flex-col flex-1 min-h-0 overflow-y-auto">
          <div class="sticky top-0 z-20 hidden lg:flex h-12 shrink-0 items-center gap-2 border-b bg-background px-3">
            <IconButton
              :label="sidebarCollapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')"
              @click="sidebarCollapsed = !sidebarCollapsed"
            >
              <PanelLeft v-if="sidebarCollapsed" class="size-4" />
              <PanelLeftClose v-else class="size-4" />
            </IconButton>
            <Breadcrumb :current-label="breadcrumbLabel" class="flex-1" />
            <Button v-if="aprsMissing" variant="outline" size="sm" class="ml-auto"
              @click="router.push('/admin/aprs')">
              <Satellite class="size-4" />
              <span>{{ t('aprs.notConfigured') }}</span>
            </Button>
            <Button v-if="showRequestsButton" variant="outline" size="sm"
              :class="!aprsMissing && 'ml-auto'"
              @click="goToRequests">
              <ClipboardList class="size-4" />
              <span>{{ t('admin.pendingRequests') }}</span>
              <StatusBadge tone="warning" size="sm" class="tabular-nums">{{ pendingRequestsCount }}</StatusBadge>
            </Button>
          </div>

          <PendingApprovalBanner v-if="showPendingBanner && isWide" class="shrink-0" />

          <div
            :class="[
              'relative flex flex-col grow',
              fullBleed
                ? 'min-h-0'
                : [
                    'shrink-0 px-6 lg:px-8 lg:pt-5 pb-[calc(7rem+env(safe-area-inset-bottom,0px))] lg:pb-0',
                    isDetail
                      ? 'pt-[calc(4rem+env(safe-area-inset-top,0px))]'
                      : 'pt-[calc(1.25rem+env(safe-area-inset-top,0px))]'
                  ]
            ]"
          >
            <h1 v-if="fullBleed" class="sr-only">
              <slot name="title">{{ pageTitle }}</slot>
            </h1>

            <!-- One header for both widths, so the slots render once. Narrow detail pages turn it into the compact bar. -->
            <header
              v-else
              :class="[
                'shrink-0 lg:mb-4',
                isDetail
                  ? 'max-lg:fixed max-lg:inset-x-0 max-lg:top-0 max-lg:z-20 max-lg:pt-[env(safe-area-inset-top,0px)]'
                  : 'mb-4',
                isDetail && !isWide && 'trac-glass rounded-none border-x-0 border-t-0'
              ]"
            >
              <div
                :class="[
                  'flex lg:flex-row lg:flex-wrap lg:items-center lg:gap-3',
                  isDetail ? 'h-12 items-center gap-2 px-2 lg:h-auto lg:px-0' : 'flex-col gap-3'
                ]"
              >
                <IconButton
                  v-if="isDetail && parentRoute"
                  :label="t('common.back')"
                  size="icon-lg"
                  class="lg:hidden"
                  @click="goBack"
                >
                  <ChevronLeft class="size-5" />
                </IconButton>
                <h1
                  ref="titleRef"
                  :class="[
                    'min-w-0 lg:flex-1 lg:basis-60 lg:text-3xl lg:font-bold lg:break-words',
                    isDetail
                      ? 'flex-1 truncate text-center text-base font-semibold lg:text-left lg:whitespace-normal'
                      : 'text-3xl font-bold break-words'
                  ]"
                >
                  <slot name="title">{{ pageTitle }}</slot>
                </h1>
                <div
                  v-if="slots.actions"
                  :class="['flex flex-wrap items-center gap-2 lg:ml-auto lg:justify-end', isDetail && 'min-w-11 shrink-0 justify-end']"
                >
                  <slot name="actions" />
                </div>
                <span v-else-if="isDetail" class="size-11 shrink-0 lg:hidden" aria-hidden="true" />
              </div>
            </header>

            <PendingApprovalBanner
              v-if="showPendingBanner && !isWide"
              :class="['shrink-0', fullBleed ? 'm-3' : 'mb-4']"
            />

            <div :class="['grow', fullBleed && 'relative min-h-0']">
              <slot />
            </div>

            <AppFooter v-if="!fullBleed" hide-toggles class="mt-6 pt-4 pb-1 flex-shrink-0" />
          </div>
        </main>
      </div>
    </div>

    <!-- Compact bar of pages with a large title. -->
    <div
      v-if="!isDetail && !fullBleed"
      :class="[
        'lg:hidden fixed inset-x-0 top-0 z-20 trac-glass rounded-none border-x-0 border-t-0 pt-[env(safe-area-inset-top,0px)]',
        'transition-opacity duration-150 motion-reduce:transition-none',
        titleVisible ? 'opacity-0 pointer-events-none' : 'opacity-100'
      ]"
      aria-hidden="true"
    >
      <div class="flex h-12 items-center justify-center px-4">
        <p class="truncate text-base font-semibold">{{ pageTitle }}</p>
      </div>
    </div>

    <MobileMenuPanel :pending-requests-count="pendingRequestsCount" :aprs-missing="aprsMissing" />
    <BottomNav
      :menu-badge="showRequestsButton || aprsMissing"
      :menu-badge-label="showRequestsButton ? t('admin.pendingRequests') : t('aprs.notConfigured')"
    />
    <CommandPalette />
  </div>
</template>
