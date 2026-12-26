<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ChevronDown, CircleHelp, MessageSquareText, Search } from 'lucide-vue-next'
import UserMenu from './UserMenu.vue'
import { HELP_URL } from '@/constants/links'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useCommandPalette } from '@/composables/useCommandPalette'
import { useNavItems } from '@/composables/useNavItems'
import { useAuthStore } from '@/stores/auth'
import { useFeedbackStore } from '@/stores/feedback'

const COLLAPSED_STORAGE_KEY = 'trac-sidebar-collapsed'
const ADMIN_OPEN_STORAGE_KEY = 'trac-sidebar-admin-open'

const props = defineProps<{
  collapsed: boolean
}>()

const emit = defineEmits<{
  'update:collapsed': [value: boolean]
}>()

const sidebarHovered = ref(false)
const userMenuOpen = ref(false)
const adminOpen = ref(localStorage.getItem(ADMIN_OPEN_STORAGE_KEY) !== 'false')

const { t } = useI18n()
const authStore = useAuthStore()
const feedbackStore = useFeedbackStore()
const { open: openPalette } = useCommandPalette()
const { navGroups, canOpen, isActive } = useNavItems()

const effectiveExpanded = computed(
  () => !props.collapsed || sidebarHovered.value || userMenuOpen.value,
)

const isMac = typeof navigator !== 'undefined' && navigator.platform.startsWith('Mac')
const shortcutHint = isMac ? '⌘K' : 'Ctrl K'

onMounted(() => {
  if (localStorage.getItem(COLLAPSED_STORAGE_KEY) === 'true' && !props.collapsed) {
    emit('update:collapsed', true)
  }
})

watch(
  () => props.collapsed,
  (value) => {
    localStorage.setItem(COLLAPSED_STORAGE_KEY, String(value))
  },
)

function toggleAdminOpen() {
  adminOpen.value = !adminOpen.value
  localStorage.setItem(ADMIN_OPEN_STORAGE_KEY, String(adminOpen.value))
}

function openFeedbackSheet() {
  feedbackStore.openSheet()
}
</script>

<template>
  <aside
    :class="[
      'fixed top-0 left-0 z-40 hidden h-screen flex-col bg-sidebar transition-[width] duration-300 motion-reduce:transition-none lg:flex',
      effectiveExpanded ? 'w-64' : 'w-16',
    ]"
    @mouseenter="sidebarHovered = true"
    @mouseleave="sidebarHovered = false"
  >
    <div class="flex h-14 shrink-0 items-center px-2">
      <RouterLink
        to="/dashboard"
        :class="[
          'flex w-full items-center gap-3 rounded-md py-1.5 select-none',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
          effectiveExpanded ? 'px-3' : 'justify-center',
        ]"
      >
        <img src="/logo-s.svg" alt="TRAC" class="size-7 shrink-0" />
        <span v-if="effectiveExpanded" class="truncate text-xl font-extrabold tracking-wide">
          TRAC
        </span>
      </RouterLink>
    </div>

    <div class="shrink-0 px-2 pb-2">
      <Tooltip :disabled="effectiveExpanded">
        <TooltipTrigger as-child>
          <button
            type="button"
            :aria-label="t('nav.search')"
            :class="[
              'flex w-full items-center gap-3 rounded-md py-1.5 text-sm transition-colors',
              'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
              effectiveExpanded ? 'px-3' : 'justify-center px-3',
            ]"
            @click="openPalette"
          >
            <Search class="size-5 shrink-0" aria-hidden="true" />
            <template v-if="effectiveExpanded">
              <span class="flex-1 truncate text-left">{{ t('nav.search') }}</span>
              <kbd
                class="rounded-sm border bg-background/60 px-1.5 py-0.5 font-sans text-2xs font-medium text-muted-foreground"
                aria-hidden="true"
              >
                {{ shortcutHint }}
              </kbd>
            </template>
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">{{ t('nav.search') }}</TooltipContent>
      </Tooltip>
    </div>

    <nav :aria-label="t('nav.menu')" class="flex-1 overflow-y-auto px-2 py-1">
      <template v-for="(group, groupIndex) in navGroups" :key="group.key">
        <div :class="groupIndex > 0 && effectiveExpanded ? 'mt-4' : undefined">
          <template v-if="effectiveExpanded">
            <button
              v-if="group.key === 'admin'"
              type="button"
              :aria-expanded="adminOpen"
              class="flex w-full items-center justify-between rounded-md px-3 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
              @click="toggleAdminOpen"
            >
              <span>{{ group.label }}</span>
              <ChevronDown
                :class="[
                  'size-3.5 transition-transform duration-200 motion-reduce:transition-none',
                  adminOpen ? '' : '-rotate-90',
                ]"
                aria-hidden="true"
              />
            </button>
            <p
              v-else
              class="px-3 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground"
            >
              {{ group.label }}
            </p>
          </template>
          <div
            v-else-if="group.key !== 'admin' || adminOpen"
            class="mx-2 my-2 border-t"
            role="separator"
          />

          <div
            v-if="group.key !== 'admin' || adminOpen"
            class="mt-1 space-y-0.5"
          >
            <template v-for="item in group.items" :key="item.key">
              <Tooltip :disabled="effectiveExpanded">
                <TooltipTrigger as-child>
                  <RouterLink
                    :to="item.route"
                    :aria-label="!effectiveExpanded ? item.label : undefined"
                    :aria-current="isActive(item) ? 'page' : undefined"
                    :class="[
                      'flex items-center gap-3 rounded-md border px-3 py-1.5 text-sm transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                      !effectiveExpanded && 'justify-center',
                      isActive(item)
                        ? 'relative overflow-hidden border-transparent bg-sidebar-accent font-semibold text-sidebar-accent-foreground before:absolute before:inset-y-0 before:left-0 before:w-0.75 before:bg-primary'
                        : 'border-transparent text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground',
                    ]"
                  >
                    <component
                      :is="item.icon"
                      :class="['size-5 shrink-0', isActive(item) && 'text-primary']"
                      aria-hidden="true"
                    />
                    <span v-if="effectiveExpanded" class="truncate">{{ item.label }}</span>
                  </RouterLink>
                </TooltipTrigger>
                <TooltipContent side="right">{{ item.label }}</TooltipContent>
              </Tooltip>

              <template v-if="effectiveExpanded && item.children?.length">
                <RouterLink
                  v-for="child in item.children.filter(canOpen)"
                  :key="child.route"
                  :to="child.route"
                  :aria-current="isActive(child) ? 'page' : undefined"
                  :class="[
                    'flex items-center rounded-md border py-1.5 pr-3 pl-11 text-sm transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                    isActive(child)
                      ? 'relative overflow-hidden border-transparent bg-sidebar-accent font-semibold text-sidebar-accent-foreground before:absolute before:inset-y-0 before:left-0 before:w-0.75 before:bg-primary'
                      : 'border-transparent text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground',
                  ]"
                >
                  <span class="truncate">{{ child.label }}</span>
                </RouterLink>
              </template>
            </template>
          </div>
        </div>
      </template>
    </nav>

    <div v-if="authStore.isAuthenticated" class="shrink-0 space-y-2 border-t p-2">
      <Tooltip :disabled="effectiveExpanded">
        <TooltipTrigger as-child>
          <a
            :href="HELP_URL"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="t('nav.help')"
            :class="[
              'flex w-full items-center gap-3 rounded-md px-3 py-1.5 text-left text-sm transition-colors',
              'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
              !effectiveExpanded && 'justify-center',
            ]"
          >
            <CircleHelp class="size-5 shrink-0" aria-hidden="true" />
            <span v-if="effectiveExpanded" class="truncate">{{ t('nav.help') }}</span>
          </a>
        </TooltipTrigger>
        <TooltipContent side="right">{{ t('nav.help') }}</TooltipContent>
      </Tooltip>

      <Tooltip :disabled="effectiveExpanded">
        <TooltipTrigger as-child>
          <button
            type="button"
            :aria-label="t('feedback.openSheet')"
            :class="[
              'flex w-full items-center gap-3 rounded-md px-3 py-1.5 text-left text-sm transition-colors',
              'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
              !effectiveExpanded && 'justify-center',
            ]"
            @click="openFeedbackSheet"
          >
            <MessageSquareText class="size-5 shrink-0" aria-hidden="true" />
            <span v-if="effectiveExpanded" class="truncate">{{ t('feedback.openSheet') }}</span>
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">{{ t('feedback.openSheet') }}</TooltipContent>
      </Tooltip>

      <UserMenu v-model:open="userMenuOpen" :collapsed="!effectiveExpanded" />
    </div>
  </aside>
</template>
