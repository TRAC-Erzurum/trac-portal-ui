<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Home, Map, Menu } from 'lucide-vue-next'
import { useMenuPanel } from '@/composables/useMenuPanel'
import { useNavItems } from '@/composables/useNavItems'

const props = defineProps<{
  /** Shows a dot on "Menü" (requests are pending for a user who can see /admin/requests). */
  menuBadge?: boolean
}>()

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const menuPanel = useMenuPanel()
const { canOpen } = useNavItems()

const routeItems = computed(() => [
  { icon: Home, label: t('nav.dashboard'), route: '/dashboard' },
  { icon: Map, label: t('nav.map'), route: '/map' },
].filter(canOpen))

function isActive(path: string) {
  if (menuPanel.isOpen.value) return false
  return route.path === path || route.path.startsWith(path + '/')
}

/** On the current page only the panel closes, which also steps back over its history entry. */
function goTo(path: string) {
  const samePage = router.resolve(path).fullPath === route.fullPath
  menuPanel.close()
  if (!samePage) router.push(path)
}

const itemClass = (active: boolean) => [
  'relative flex flex-col items-center justify-center flex-1 h-full transition-colors cursor-pointer',
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
  active ? 'text-primary' : 'text-muted-foreground',
]
</script>

<template>
  <nav
    class="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t bg-background pb-[env(safe-area-inset-bottom,0px)]"
  >
    <div class="flex h-16 items-center justify-around">
      <button
        v-for="item in routeItems"
        :key="item.route"
        type="button"
        :class="itemClass(isActive(item.route))"
        :aria-current="isActive(item.route) ? 'page' : undefined"
        @click="goTo(item.route)"
      >
        <component :is="item.icon" class="size-5" aria-hidden="true" />
        <span class="text-xs mt-1">{{ item.label }}</span>
      </button>
      <button
        type="button"
        :class="itemClass(menuPanel.isOpen.value)"
        :aria-expanded="menuPanel.isOpen.value"
        @click="menuPanel.toggle()"
      >
        <span class="relative">
          <Menu class="size-5" aria-hidden="true" />
          <span
            v-if="props.menuBadge"
            class="absolute -top-0.5 -right-1 size-2 rounded-full bg-warning"
            aria-hidden="true"
          />
        </span>
        <span class="text-xs mt-1">{{ t('nav.menu') }}</span>
        <span v-if="props.menuBadge" class="sr-only">{{ t('admin.pendingRequests') }}</span>
      </button>
    </div>
  </nav>
</template>
