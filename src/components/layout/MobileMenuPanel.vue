<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { BookOpen, ClipboardList, Inbox, KeyRound, LogOut, MessageSquareText, UserCircle, UserCog } from 'lucide-vue-next'
import LangToggle from './LangToggle.vue'
import ThemeToggle from './ThemeToggle.vue'
import { StatusBadge } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { UserAvatar } from '@/components/ui/user-avatar'
import { useMenuPanel } from '@/composables/useMenuPanel'
import { useNavItems } from '@/composables/useNavItems'
import { useAuthStore } from '@/stores/auth'
import { useFeedbackStore } from '@/stores/feedback'

/**
 * Narrow-screen Menü panel (below `lg`). Opened from `BottomNav` through `useMenuPanel`.
 *
 * History: opening pushes an entry for the same location (state `menuPanel: true`), so browser
 * back closes the panel. A navigation that starts while that entry is current replaces it; closing
 * without navigating steps back over it. Either way the panel leaves no entry behind.
 */
const props = defineProps<{
  /** Pending request count from `AppLayout`. */
  pendingRequestsCount: number
}>()

const MENU_STATE_KEY = 'menuPanel'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const feedbackStore = useFeedbackStore()
const { isOpen, close } = useMenuPanel()
const { navItems, canOpen, isActive } = useNavItems()

const panelRef = ref<HTMLElement | null>(null)
let returnFocusTo: HTMLElement | null = null

const appItems = computed(() =>
  navItems.value.filter((item) => item.route !== '/map' && canOpen(item))
)

const adminItems = computed(() => [
  { icon: ClipboardList, label: t('inventory.inventoryManagement'), route: '/admin/inventory' },
  { icon: UserCog, label: t('nav.userManagement'), route: '/admin/users' },
  { icon: KeyRound, label: t('nav.oidcClients'), route: '/admin/oidc-clients' },
  { icon: Inbox, label: t('nav.feedback'), route: '/admin/feedback' },
])

const showPendingRequests = computed(
  () => authStore.canManageRequestQueues && props.pendingRequestsCount > 0
)

function itemClass(active: boolean) {
  return active
    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
    : 'text-sidebar-foreground hover:bg-sidebar-accent/50'
}

function hrefOf(path: string) {
  return router.resolve(path).href
}

/** Closes the panel and opens `path`; the menu history entry is replaced, not kept. */
function go(path: string) {
  const samePage = router.resolve(path).fullPath === route.fullPath
  close()
  if (!samePage) router.push(path)
}

function openFeedback() {
  close()
  feedbackStore.openSheet()
}

async function logout() {
  close()
  await authStore.logout()
  router.push('/')
}

// --- History entry -------------------------------------------------------

function menuEntryIsCurrent() {
  return window.history.state?.[MENU_STATE_KEY] === true
}

/** True while the router handles a popstate (browser back/forward). */
let popping = false
/** True between a navigation's first guard and its end. */
let navigating = false
/** True while the guard below has redirected a navigation to a replace. */
let replacing = false

function onPopState() {
  popping = true
  if (isOpen.value && !menuEntryIsCurrent()) close()
}

const removeBeforeEach = router.beforeEach((to) => {
  navigating = true
  if (popping || replacing || !menuEntryIsCurrent()) return
  // Leaving the menu entry by a push: replace it instead, and drop the marker.
  replacing = true
  close()
  return {
    path: to.path,
    query: to.query,
    hash: to.hash,
    replace: true,
    state: { [MENU_STATE_KEY]: false },
  }
})

const removeAfterEach = router.afterEach(() => {
  navigating = false
  popping = false
  replacing = false
  // Browser forward onto a menu entry reopens the panel.
  if (menuEntryIsCurrent() && !isOpen.value) isOpen.value = true
})

watch(isOpen, async (open) => {
  if (open) {
    returnFocusTo = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (!menuEntryIsCurrent()) {
      router.push({
        path: route.path,
        query: route.query,
        hash: route.hash,
        force: true,
        state: { [MENU_STATE_KEY]: true },
      })
    }
    await nextTick()
    panelRef.value?.focus()
    return
  }

  // Closed without leaving the page (Escape, Menü tapped again, current page picked): step back
  // over the menu entry. Waits a task so a navigation started together with the close runs its
  // guard first and replaces the entry itself.
  setTimeout(() => {
    if (!isOpen.value && !navigating && menuEntryIsCurrent()) router.back()
  })
  const target = returnFocusTo
  returnFocusTo = null
  if (target?.isConnected && (!document.activeElement || document.activeElement === document.body)) {
    target.focus()
  }
})

// Capture phase: runs before the router's own listener, so `popping` is set before the guards
// run and `afterEach` always resets it.
onMounted(() => window.addEventListener('popstate', onPopState, true))
onBeforeUnmount(() => {
  window.removeEventListener('popstate', onPopState, true)
  removeBeforeEach()
  removeAfterEach()
})
</script>

<template>
  <Transition
    enter-active-class="transition duration-150 ease-out motion-reduce:transition-none"
    enter-from-class="translate-y-2 opacity-0"
    enter-to-class="translate-y-0 opacity-100"
  >
    <div
      v-if="isOpen"
      id="mobile-menu-panel"
      ref="panelRef"
      role="dialog"
      :aria-label="t('nav.menu')"
      tabindex="-1"
      class="fixed inset-x-0 top-0 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] z-40 overflow-y-auto overscroll-contain border-b bg-sidebar text-sidebar-foreground focus:outline-none lg:hidden"
      @keydown.esc.stop="close"
    >
      <nav :aria-label="t('nav.menu')" class="flex flex-col gap-4 p-4">
        <!-- 1. Profile -->
        <section v-if="authStore.isAuthenticated" class="space-y-1">
          <a
            :href="hrefOf('/account')"
            class="flex items-center gap-3 rounded-md p-3 text-sidebar-foreground transition-colors hover:bg-sidebar-accent/50"
            @click.prevent="go('/account')"
          >
            <UserAvatar :picture="authStore.user?.picture" class="size-12 shrink-0" />
            <div class="min-w-0">
              <p v-if="authStore.user?.fullName" class="truncate font-medium">{{ authStore.user.fullName }}</p>
              <p v-if="authStore.user?.callSign" class="truncate font-mono text-sm">{{ authStore.user.callSign }}</p>
              <p v-if="authStore.user?.email" class="truncate text-sm text-muted-foreground">{{ authStore.user.email }}</p>
            </div>
          </a>
          <a
            :href="hrefOf('/account')"
            :aria-current="isActive({ route: '/account' }) ? 'page' : undefined"
            :class="['flex items-center gap-3 rounded-md px-3 py-2 transition-colors', itemClass(isActive({ route: '/account' }))]"
            @click.prevent="go('/account')"
          >
            <UserCircle class="size-5 shrink-0" aria-hidden="true" />
            <span class="truncate">{{ t('nav.account') }}</span>
          </a>
          <a
            v-if="authStore.user?.operator?.id"
            :href="hrefOf('/logbook')"
            :aria-current="isActive({ route: '/logbook' }) ? 'page' : undefined"
            :class="['flex items-center gap-3 rounded-md px-3 py-2 transition-colors', itemClass(isActive({ route: '/logbook' }))]"
            @click.prevent="go('/logbook')"
          >
            <BookOpen class="size-5 shrink-0" aria-hidden="true" />
            <span class="truncate">{{ t('nav.logbook') }}</span>
          </a>
        </section>
        <Button v-else class="w-full" @click="go('/login')">{{ t('auth.login') }}</Button>

        <!-- 2. Pending requests -->
        <a
          v-if="showPendingRequests"
          :href="hrefOf('/admin/requests')"
          :aria-current="isActive({ route: '/admin/requests' }) ? 'page' : undefined"
          :class="['flex items-center gap-3 rounded-md px-3 py-2 transition-colors', itemClass(isActive({ route: '/admin/requests' }))]"
          @click.prevent="go('/admin/requests')"
        >
          <ClipboardList class="size-5 shrink-0" aria-hidden="true" />
          <span class="min-w-0 flex-1 truncate">{{ t('admin.pendingRequests') }}</span>
          <StatusBadge tone="warning" class="tabular-nums">{{ pendingRequestsCount }}</StatusBadge>
        </a>

        <!-- 3. App sections -->
        <section class="space-y-1 border-t border-sidebar-border pt-4">
          <template v-for="item in appItems" :key="item.route">
            <a
              :href="hrefOf(item.route)"
              :aria-current="isActive(item) ? 'page' : undefined"
              :class="['flex items-center gap-3 rounded-md px-3 py-2 transition-colors', itemClass(isActive(item))]"
              @click.prevent="go(item.route)"
            >
              <component :is="item.icon" class="size-5 shrink-0" aria-hidden="true" />
              <span class="truncate">{{ item.label }}</span>
            </a>
            <a
              v-for="child in item.children ?? []"
              :key="child.route"
              :href="hrefOf(child.route)"
              :aria-current="isActive(child) ? 'page' : undefined"
              :class="['flex items-center rounded-md py-1.5 pr-3 pl-11 text-sm transition-colors', itemClass(isActive(child))]"
              @click.prevent="go(child.route)"
            >
              <span class="truncate">{{ child.label }}</span>
            </a>
          </template>
        </section>

        <!-- 4. Administration -->
        <section v-if="authStore.isSuperAdmin" class="space-y-1 border-t border-sidebar-border pt-4">
          <p class="px-3 pb-1 text-xs font-medium text-muted-foreground">{{ t('nav.administration') }}</p>
          <a
            v-for="item in adminItems"
            :key="item.route"
            :href="hrefOf(item.route)"
            :aria-current="isActive(item) ? 'page' : undefined"
            :class="['flex items-center gap-3 rounded-md px-3 py-2 transition-colors', itemClass(isActive(item))]"
            @click.prevent="go(item.route)"
          >
            <component :is="item.icon" class="size-5 shrink-0" aria-hidden="true" />
            <span class="truncate">{{ item.label }}</span>
          </a>
        </section>

        <!-- 5. Settings -->
        <div class="flex items-center gap-2 border-t border-sidebar-border pt-4">
          <ThemeToggle />
          <LangToggle />
        </div>

        <!-- 6. Feedback -->
        <button
          v-if="authStore.isAuthenticated"
          type="button"
          class="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sidebar-foreground transition-colors hover:bg-sidebar-accent/50"
          @click="openFeedback"
        >
          <MessageSquareText class="size-5 shrink-0" aria-hidden="true" />
          <span class="truncate">{{ t('feedback.openSheet') }}</span>
        </button>

        <!-- 7. Sign out -->
        <Button v-if="authStore.isAuthenticated" variant="destructive" class="w-full" @click="logout">
          <LogOut class="size-4" aria-hidden="true" />
          {{ t('auth.logout') }}
        </Button>
      </nav>
    </div>
  </Transition>
</template>
