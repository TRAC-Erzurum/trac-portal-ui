<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { MessageSquareText, PanelLeft, PanelLeftClose } from 'lucide-vue-next'
import IconButton from '@/components/shared/IconButton.vue'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useAuthStore } from '@/stores/auth'
import { useFeedbackStore } from '@/stores/feedback'
import { useNavItems, type NavChild } from '@/composables/useNavItems'

const props = defineProps<{
  collapsed: boolean
}>()

const emit = defineEmits<{
  'update:collapsed': [value: boolean]
}>()

const sidebarHovered = ref(false)
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const feedbackStore = useFeedbackStore()

const effectiveExpanded = computed(() => !props.collapsed || sidebarHovered.value)

const { navItems: allNavItems } = useNavItems()

/** Guests see only the items they may open (hidden, not greyed). */
const navItems = computed(() =>
  allNavItems.value.filter((item) => !(item.restricted && authStore.isGuest))
)

function isActive(item: { route: string; children?: NavChild[] }) {
  const path = item.route
  if (item.children?.some((child) => isActive(child))) return false
  return route.path === path || route.path.startsWith(path + '/')
}

function handleNavClick(path: string, event: Event) {
  event.preventDefault()
  router.push(path)
}

function toggleCollapse() {
  emit('update:collapsed', !props.collapsed)
}

function openFeedbackSheet() {
  feedbackStore.openSheet()
}
</script>

<template>
  <aside :class="[
    'hidden lg:flex flex-col h-screen bg-sidebar border-r border-sidebar-border transition-all duration-300 fixed top-0 left-0 z-40',
    effectiveExpanded ? 'w-64' : 'w-16'
  ]" @mouseenter="sidebarHovered = true" @mouseleave="sidebarHovered = false">
    <div class="h-16.25 flex items-center flex-shrink-0">
      <div :class="['flex items-center gap-3 py-2 text-sm font-medium', effectiveExpanded ? 'px-3' : 'justify-center px-0 w-full']" @click="$router.push('/dashboard')" style="user-select: none; cursor: pointer;">
        <img src="/logo-s.svg" alt="TRAC" class="size-7 flex-shrink-0" />
        <span v-if="effectiveExpanded" class="text-xl font-extrabold tracking-wide truncate">TRAC</span>
      </div>
    </div>

    <nav class="flex-1 p-2 space-y-1 overflow-y-auto">
      <template v-for="item in navItems" :key="item.route">
        <a href="#" @click="handleNavClick(item.route, $event)" :class="[
          'flex items-center gap-3 rounded-md transition-colors cursor-pointer',
          effectiveExpanded ? 'px-3 py-2' : 'justify-center px-2 py-2',
          isActive(item)
            ? 'bg-sidebar-accent text-sidebar-accent-foreground'
            : 'text-sidebar-foreground hover:bg-sidebar-accent/50'
        ]" :title="!effectiveExpanded ? item.label : undefined">
          <component :is="item.icon" class="size-5 flex-shrink-0" />
          <span v-if="effectiveExpanded" class="truncate">{{ item.label }}</span>
        </a>
        <template v-if="effectiveExpanded">
          <a
            v-for="child in item.children ?? []"
            :key="child.route"
            href="#"
            @click="handleNavClick(child.route, $event)"
            :class="[
              'flex items-center rounded-md transition-colors cursor-pointer py-1.5 pl-11 pr-3 text-sm',
              isActive(child)
                ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                : 'text-sidebar-foreground hover:bg-sidebar-accent/50'
            ]"
          >
            <span class="truncate">{{ child.label }}</span>
          </a>
        </template>
      </template>
    </nav>

    <div class="border-t border-sidebar-border flex-shrink-0 p-2 space-y-2">
      <Tooltip v-if="authStore.isAuthenticated" :disabled="effectiveExpanded">
        <TooltipTrigger as-child>
          <button
            type="button"
            :class="[
              'flex w-full items-center gap-3 rounded-md text-left text-sm font-normal transition-colors cursor-pointer',
              effectiveExpanded ? 'px-3 py-2' : 'justify-center px-2 py-2',
              'text-sidebar-foreground hover:bg-sidebar-accent/50',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar',
            ]"
            :aria-label="t('feedback.openSheet')"
            @click="openFeedbackSheet"
          >
            <MessageSquareText class="size-5 flex-shrink-0" aria-hidden="true" />
            <span v-if="effectiveExpanded" class="truncate">{{ t('feedback.openSheet') }}</span>
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">{{ t('feedback.openSheet') }}</TooltipContent>
      </Tooltip>
      <IconButton
        :label="collapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')"
        size="icon"
        class="w-full h-9"
        @click="toggleCollapse"
      >
        <component :is="collapsed ? PanelLeft : PanelLeftClose" class="size-4" />
      </IconButton>
    </div>
  </aside>
</template>