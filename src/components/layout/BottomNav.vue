<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useEventListener } from '@vueuse/core'
import { Home, Map, Menu, X } from 'lucide-vue-next'
import { useMenuPanel } from '@/composables/useMenuPanel'
import { useNavItems } from '@/composables/useNavItems'

const props = defineProps<{
  /** Shows a dot on "Menü" (requests are pending for a user who can see /admin/requests). */
  menuBadge?: boolean
  /** What the dot stands for, for screen readers. */
  menuBadgeLabel?: string
}>()

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const menuPanel = useMenuPanel()
const { canOpen, isActive } = useNavItems()

const routeItems = computed(() => [
  { icon: Home, label: t('nav.dashboard'), route: '/dashboard' },
  { icon: Map, label: t('nav.map'), route: '/map' },
].filter(canOpen))

function isCurrent(path: string) {
  return !menuPanel.isOpen.value && isActive({ route: path })
}

/** On the current page only the panel closes, which also steps back over its history entry. */
function goTo(path: string) {
  if (router.resolve(path).fullPath === route.fullPath) menuPanel.close()
  else menuPanel.navigate(router, path)
}

// --- Shrink on scroll ----------------------------------------------------

const shrunk = ref(false)
/** Furthest scroll position in the current direction; a change is measured from it. */
let anchor = 0

// Captured on the document, so it does not matter whether `#app-main` is mounted yet.
useEventListener(
  document,
  'scroll',
  (event: Event) => {
    const target = event.target
    if (!(target instanceof HTMLElement) || target.id !== 'app-main') return
    const top = target.scrollTop
    if (!shrunk.value && top > 80 && top - anchor > 8) shrunk.value = true
    else if (shrunk.value && anchor - top > 8) shrunk.value = false
    else if (shrunk.value ? top < anchor : top > anchor) return
    anchor = top
  },
  { capture: true, passive: true },
)

watch([() => route.path, menuPanel.isOpen], () => {
  shrunk.value = false
})

const itemClass = (active: boolean) => [
  'relative flex flex-col items-center justify-center flex-1 min-w-0 rounded-full transition-colors cursor-pointer',
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
  active ? 'bg-foreground/8 text-primary' : 'text-muted-foreground',
]

const labelClass = computed(() => (shrunk.value ? 'sr-only' : 'text-xs mt-0.5'))
</script>

<template>
  <!-- The capsule and, beside it, the dock slot that `MobileFab` teleports into. -->
  <div
    class="group/dock pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] z-40 flex items-center justify-center gap-2.5 px-3 lg:hidden"
    :data-shrunk="shrunk"
  >
    <nav
      :class="[
        'trac-glass pointer-events-auto flex w-full max-w-xs min-w-0 rounded-full p-1.5 transition-[height] duration-250 motion-reduce:transition-none',
        shrunk ? 'h-12' : 'h-16',
      ]"
    >
      <button
        v-for="item in routeItems"
        :key="item.route"
        type="button"
        :class="itemClass(isCurrent(item.route))"
        :aria-current="isCurrent(item.route) ? 'page' : undefined"
        @click="goTo(item.route)"
      >
        <component :is="item.icon" class="size-5" aria-hidden="true" />
        <span :class="labelClass">{{ item.label }}</span>
      </button>
      <button
        id="mobile-menu-button"
        type="button"
        :class="itemClass(menuPanel.isOpen.value)"
        :aria-expanded="menuPanel.isOpen.value"
        @click="menuPanel.toggle()"
      >
        <span class="relative">
          <X v-if="menuPanel.isOpen.value" class="size-5" aria-hidden="true" />
          <Menu v-else class="size-5" aria-hidden="true" />
          <span
            v-if="props.menuBadge"
            class="absolute -top-0.5 -right-1 size-2 rounded-full bg-warning"
            aria-hidden="true"
          />
        </span>
        <span :class="labelClass">{{ menuPanel.isOpen.value ? t('common.close') : t('nav.menu') }}</span>
        <span v-if="props.menuBadge" class="sr-only">{{ props.menuBadgeLabel }}</span>
      </button>
    </nav>
    <!-- Using the dock action closes the Menü card. -->
    <div
      id="mobile-dock"
      class="pointer-events-auto hidden shrink-0 has-[>button]:block"
      @click="menuPanel.close()"
    />
  </div>
</template>
