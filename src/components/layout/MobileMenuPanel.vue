<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useEventListener } from '@vueuse/core'
import {
  Blend,
  ChevronRight,
  Globe,
  LogOut,
  MessageSquareText,
  CircleHelp,
  Monitor,
  Moon,
  Pin,
  PinOff,
  Search,
  Sun,
} from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import StatusBadge from '@/components/shared/StatusBadge.vue'
import { UserAvatar } from '@/components/ui/user-avatar'
import { useCommandPalette } from '@/composables/useCommandPalette'
import { MENU_STATE_KEY, menuEntryIsCurrent, useMenuPanel } from '@/composables/useMenuPanel'
import { useMenuPins } from '@/composables/useMenuPins'
import { useNavItems, type NavItem } from '@/composables/useNavItems'
import { useAuthStore } from '@/stores/auth'
import { useFeedbackStore } from '@/stores/feedback'
import { useLocaleStore } from '@/stores/locale'
import { useThemeStore } from '@/stores/theme'
import { HELP_URL } from '@/constants/links'

/**
 * Narrow-screen Menü card (below `lg`), over a scrim. Opened from `BottomNav` through `useMenuPanel`.
 *
 * History: opening pushes an entry for the same location (state `menuPanel: true`), so browser
 * back closes the card. A navigation that starts while that entry is current replaces it; closing
 * without navigating steps back over it. Either way the panel leaves no entry behind.
 */
const props = defineProps<{
  /** Pending request count from `AppLayout`. */
  pendingRequestsCount: number
  /** Super admin: the APRS login is not set. */
  aprsMissing?: boolean
}>()

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const feedbackStore = useFeedbackStore()
const localeStore = useLocaleStore()
const themeStore = useThemeStore()
const palette = useCommandPalette()
const { isOpen, close, navigate, isLeaving } = useMenuPanel()
const { navGroups, isActive } = useNavItems()

const panelRef = ref<HTMLElement | null>(null)

/** Every visible section but the two on the bottom bar, in navigation order. */
const sections = computed(() =>
  navGroups.value
    .filter((group) => group.key !== 'admin')
    .flatMap((group) => group.items)
    .filter((item) => item.key !== 'dashboard' && item.key !== 'map')
)
const adminItems = computed(() => navGroups.value.find((group) => group.key === 'admin')?.items ?? [])

// --- Pins ----------------------------------------------------------------

const { pins, isPinned, canPin, togglePin } = useMenuPins(sections)
const showPins = computed(() => sections.value.length >= 6)
const editingPins = ref(false)

/** The tile that was tapped moves to the other grid, so keep focus inside the card. */
async function changePin(key: string) {
  togglePin(key)
  await nextTick()
  if (document.activeElement === document.body) panelRef.value?.focus()
}

const tileGroups = computed<{ label: string; items: NavItem[]; pinnable: boolean }[]>(() => [
  {
    label: t('nav.sections'),
    // Pinned sections are only in the card above, when there is one.
    items: showPins.value ? sections.value.filter((item) => !isPinned(item.key)) : sections.value,
    pinnable: true,
  },
  ...(adminItems.value.length
    ? [{ label: t('nav.administration'), items: adminItems.value, pinnable: false }]
    : []),
])

// --- Settings ------------------------------------------------------------

const settings = computed(() => [
  {
    key: 'theme',
    name: t('nav.p4.theme'),
    value: t(`theme.${themeStore.mode}`),
    icon: { system: Monitor, dark: Moon, light: Sun }[themeStore.mode],
    toggle: () => themeStore.cycleMode(),
  },
  {
    key: 'language',
    name: t('nav.p4.language'),
    value: locale.value.toUpperCase(),
    icon: Globe,
    toggle: () => localeStore.setMode(locale.value === 'tr' ? 'en' : 'tr'),
  },
  {
    key: 'transparency',
    name: t('appearance.transparency'),
    value: t(`appearance.${themeStore.transparency}`),
    icon: Blend,
    toggle: () => themeStore.setTransparency(themeStore.transparency === 'auto' ? 'off' : 'auto'),
  },
])

const showPendingRequests = computed(
  () => authStore.canManageRequestQueues && props.pendingRequestsCount > 0
)

/** The profile block leads to the own Operatör kartı when there is an operator. */
const ownCardRoute = computed(() => {
  const operatorId = authStore.user?.operator?.id
  return operatorId ? `/operators/${operatorId}` : null
})
const profileRoute = computed(() => ownCardRoute.value ?? '/account')

function hrefOf(path: string) {
  return router.resolve(path).href
}

/** On the current page only the panel closes. */
function go(path: string) {
  if (router.resolve(path).fullPath === route.fullPath) close()
  else navigate(router, path)
}

function openFeedback() {
  close()
  feedbackStore.openSheet()
}

function focusMenuButton() {
  document.getElementById('mobile-menu-button')?.focus()
}

/** The palette gives focus back to where it was opened from, so move it to "Menü" first. */
function openSearch() {
  focusMenuButton()
  close()
  palette.open()
}

// Opened by its shortcut while the card is up.
watch(palette.isOpen, (open) => {
  if (open) close()
})

useEventListener(document, 'keydown', (event: KeyboardEvent) => {
  if (event.key === 'Escape' && isOpen.value && !event.defaultPrevented) close()
})

/** Keeps Tab inside the modal card. */
function trapTab(event: KeyboardEvent) {
  const items = panelRef.value?.querySelectorAll<HTMLElement>('a[href], button')
  if (!items?.length) return
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement
  if (event.shiftKey && (active === first || active === panelRef.value)) {
    event.preventDefault()
    last?.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first?.focus()
  }
}

async function logout() {
  close()
  await authStore.logout()
  router.push('/')
}

// --- History entry -------------------------------------------------------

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
  if (popping || replacing || isLeaving() || !menuEntryIsCurrent()) return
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

const removeAfterEach = router.afterEach((_to, _from, failure) => {
  navigating = false
  popping = false
  replacing = false
  // Browser forward onto a menu entry reopens the panel; a refused `navigate` does not.
  if (menuEntryIsCurrent() && !isOpen.value && !(failure && isLeaving())) isOpen.value = true
})

watch(isOpen, async (open) => {
  if (open) {
    editingPins.value = false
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
    if (!isOpen.value && !navigating && !isLeaving() && menuEntryIsCurrent()) router.back()
  })
  const active = document.activeElement
  if (!active || active === document.body || panelRef.value?.contains(active)) focusMenuButton()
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
    enter-active-class="transition-opacity duration-200 motion-reduce:transition-none"
    enter-from-class="opacity-0"
  >
    <div v-if="isOpen" class="fixed inset-0 z-30 bg-black/25 lg:hidden" aria-hidden="true" @click="close" />
  </Transition>

  <Transition
    enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
    enter-from-class="scale-[0.96] opacity-0"
  >
    <div
      v-if="isOpen"
      id="mobile-menu-panel"
      ref="panelRef"
      role="dialog"
      aria-modal="true"
      :aria-label="t('nav.menu')"
      tabindex="-1"
      class="trac-glass fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] z-40 max-h-[calc(100dvh-6.5rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] origin-bottom-right overflow-y-auto overscroll-contain rounded-3xl p-3 text-foreground focus:outline-none lg:hidden"
      @keydown.tab="trapTab"
    >
      <nav :aria-label="t('nav.menu')" class="flex flex-col gap-4">
        <!-- 1. Search -->
        <button
          type="button"
          class="flex h-10 w-full shrink-0 items-center gap-2 rounded-full border border-border bg-foreground/7 px-4 text-sm text-muted-foreground"
          @click="openSearch"
        >
          <Search class="size-4 shrink-0" aria-hidden="true" />
          <span class="truncate">{{ t('nav.searchPlaceholder') }}</span>
        </button>

        <!-- 2. Profile -->
        <a
          v-if="authStore.isAuthenticated"
          :href="hrefOf(profileRoute)"
          :aria-current="isActive({ route: profileRoute }) ? 'page' : undefined"
          class="flex items-center gap-3 rounded-2xl p-1 transition-colors hover:bg-foreground/7"
          @click.prevent="go(profileRoute)"
        >
          <UserAvatar :picture="authStore.user?.picture" class="size-11 shrink-0" />
          <span class="min-w-0 flex-1">
            <span v-if="authStore.user?.fullName" class="block truncate font-medium">{{ authStore.user.fullName }}</span>
            <span v-if="authStore.user?.callSign" class="block truncate font-mono text-sm">{{ authStore.user.callSign }}</span>
            <span v-else class="block truncate text-sm text-muted-foreground">{{ authStore.user?.email }}</span>
          </span>
          <span class="flex shrink-0 items-center text-sm text-primary">
            {{ ownCardRoute ? t('stats.profile') : t('nav.account') }}
            <ChevronRight class="size-4" aria-hidden="true" />
          </span>
        </a>
        <Button v-else class="w-full" @click="go('/login')">{{ t('auth.login') }}</Button>
        <a
          v-if="authStore.isAuthenticated && ownCardRoute"
          :href="hrefOf('/account')"
          :aria-current="isActive({ route: '/account' }) ? 'page' : undefined"
          class="-mt-2 flex items-center gap-3 rounded-2xl px-4 py-2.5 transition-colors hover:bg-foreground/7"
          @click.prevent="go('/account')"
        >
          <span class="min-w-0 flex-1 truncate">{{ t('nav.account') }}</span>
          <ChevronRight class="size-4 shrink-0" aria-hidden="true" />
        </a>

        <!-- 3. Pending requests -->
        <a
          v-if="showPendingRequests"
          :href="hrefOf('/admin/requests')"
          :aria-current="isActive({ route: '/admin/requests' }) ? 'page' : undefined"
          class="flex items-center gap-3 rounded-2xl px-4 py-2.5 transition-colors hover:bg-foreground/7"
          @click.prevent="go('/admin/requests')"
        >
          <span class="min-w-0 flex-1 truncate">{{ t('admin.pendingRequests') }}</span>
          <StatusBadge tone="warning" size="sm" class="tabular-nums">{{ pendingRequestsCount }}</StatusBadge>
        </a>

        <a
          v-if="aprsMissing"
          :href="hrefOf('/admin/aprs')"
          :aria-current="isActive({ route: '/admin/aprs' }) ? 'page' : undefined"
          class="flex items-center gap-3 rounded-2xl px-4 py-2.5 transition-colors hover:bg-foreground/7"
          @click.prevent="go('/admin/aprs')"
        >
          <span class="min-w-0 flex-1 truncate">{{ t('aprs.notConfigured') }}</span>
          <ChevronRight class="size-4 shrink-0" aria-hidden="true" />
        </a>

        <!-- 4. Pinned -->
        <section v-if="showPins" class="space-y-2">
          <div class="flex items-center justify-between gap-2 px-1">
            <p class="text-xs font-medium text-muted-foreground">{{ t('nav.pinned') }}</p>
            <button type="button" class="text-xs font-medium text-primary" @click="editingPins = !editingPins">
              {{ editingPins ? t('common.done') : t('common.edit') }}
            </button>
          </div>
          <div v-if="pins.length" class="grid grid-cols-3 gap-2">
            <div v-for="item in pins" :key="item.key" class="relative flex min-w-0">
              <a
                :href="hrefOf(item.route)"
                :aria-current="isActive(item) ? 'page' : undefined"
                class="flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-2xl bg-primary/12 px-1 py-3 text-center text-xs text-primary"
                @click.prevent="go(item.route)"
              >
                <component :is="item.icon" class="size-6 shrink-0" aria-hidden="true" />
                <span class="line-clamp-2">{{ item.label }}</span>
              </a>
              <button
                v-if="editingPins"
                type="button"
                class="absolute -top-1.5 right-0 flex size-7 items-center justify-center rounded-full border border-border bg-primary text-primary-foreground shadow-sm"
                aria-pressed="true"
                :aria-label="t('nav.p4.pin', { name: item.label })"
                @click="changePin(item.key)"
              >
                <PinOff class="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        <!-- 5. Sections, 6. Administration -->
        <section v-for="group in tileGroups" :key="group.label" class="space-y-2">
          <p class="px-1 text-xs font-medium text-muted-foreground">{{ group.label }}</p>
          <div class="grid grid-cols-4 gap-x-1 gap-y-3">
            <div v-for="item in group.items" :key="item.key" class="relative min-w-0">
              <a
                :href="hrefOf(item.route)"
                :aria-current="isActive(item) ? 'page' : undefined"
                class="flex flex-col items-center gap-1 text-center text-xs"
                @click.prevent="go(item.route)"
              >
                <span
                  :class="[
                    'flex size-12 items-center justify-center rounded-2xl',
                    isActive(item) ? 'bg-primary text-primary-foreground' : 'bg-foreground/7',
                  ]"
                >
                  <component :is="item.icon" class="size-5" aria-hidden="true" />
                </span>
                <span class="line-clamp-2 break-words">{{ item.label }}</span>
              </a>
              <button
                v-if="group.pinnable && showPins && editingPins && canPin"
                type="button"
                class="absolute -top-1.5 right-0 flex size-7 items-center justify-center rounded-full border border-border bg-popover text-popover-foreground shadow-sm"
                aria-pressed="false"
                :aria-label="t('nav.p4.pin', { name: item.label })"
                @click="changePin(item.key)"
              >
                <Pin class="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        <!-- 7. Settings -->
        <div class="grid grid-cols-3 gap-2">
          <button
            v-for="setting in settings"
            :key="setting.key"
            type="button"
            class="flex h-10 min-w-0 items-center justify-center gap-1.5 rounded-full bg-foreground/7 px-2 text-xs"
            :aria-label="`${setting.name}: ${setting.value}`"
            :title="setting.name"
            @click="setting.toggle()"
          >
            <component :is="setting.icon" class="size-4 shrink-0" aria-hidden="true" />
            <span class="truncate">{{ setting.value }}</span>
          </button>
        </div>

        <!-- 8. Feedback and sign out -->
        <div v-if="authStore.isAuthenticated" class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" @click="openFeedback">
              <MessageSquareText class="size-4" aria-hidden="true" />
              {{ t('feedback.openSheet') }}
            </Button>
            <Button as-child variant="outline" size="sm">
              <a :href="HELP_URL" target="_blank" rel="noopener noreferrer" @click="close()">
                <CircleHelp class="size-4" aria-hidden="true" />
                {{ t('nav.help') }}
              </a>
            </Button>
          </div>
          <Button variant="destructive" size="sm" class="ml-auto" @click="logout">
            <LogOut class="size-4" aria-hidden="true" />
            {{ t('auth.logout') }}
          </Button>
        </div>
      </nav>
    </div>
  </Transition>
</template>
