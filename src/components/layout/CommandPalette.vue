<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import {
  BookOpen,
  CircleHelp, ClipboardList, CornerDownLeft, IdCard, Languages, LogOut, Moon, Palette,
  Radio, Search, Sun, SunMoon, Waves,
} from 'lucide-vue-next'
import {
  DialogContent, DialogDescription, DialogOverlay, DialogPortal, DialogRoot, DialogTitle,
  ListboxContent, ListboxItem, ListboxRoot,
} from 'reka-ui'
import { Button } from '@/components/ui/button'
import { useCommandPalette } from '@/composables/useCommandPalette'
import { HELP_URL } from '@/constants/links'
import { useNavItems, type NavItem } from '@/composables/useNavItems'
import { rankPaletteMatches } from '@/lib/palette-match'
import { useAuthStore } from '@/stores/auth'
import { useFeedbackStore } from '@/stores/feedback'
import { useLocaleStore } from '@/stores/locale'
import { useThemeStore } from '@/stores/theme'

type PaletteEntry = {
  id: string
  label: string
  section: string
  context?: string
  icon: Component
  run: () => unknown
}

const { t } = useI18n()
const router = useRouter()
const palette = useCommandPalette()
const authStore = useAuthStore()
const feedbackStore = useFeedbackStore()
const localeStore = useLocaleStore()
const themeStore = useThemeStore()
const { navGroups, canOpen } = useNavItems()
const query = ref('')
const selected = ref('')
const searchInput = ref<HTMLInputElement>()
const isMac = /Mac|iPhone|iPad/.test(navigator.platform)
const shortcut = isMac ? '⌘K' : 'Ctrl K'

const entries = computed<PaletteEntry[]>(() => {
  const pages: PaletteEntry[] = navGroups.value.flatMap((group) =>
    group.items.filter(canOpen).map((item: NavItem) => ({
      id: `page:${item.key}`,
      label: item.label,
      section: t('palette.pages'),
      context: group.label,
      icon: item.icon,
      run: () => router.push(item.route),
    })),
  )

  const operatorId = authStore.user?.operator?.id
  if (operatorId) {
    pages.push({ id: 'page:my-profile', label: t('nav.myProfile'), section: t('palette.pages'), context: t('nav.groups.personal'), icon: IdCard, run: () => router.push(`/operators/${operatorId}`) })
  }
  if (canOpen({ route: '/account' })) {
    pages.push({ id: 'page:account', label: t('nav.account'), section: t('palette.pages'), context: t('nav.groups.personal'), icon: Palette, run: () => router.push('/account') })
  }
  if (authStore.canManageRequestQueues && canOpen({ route: '/admin/requests' })) {
    pages.push({ id: 'page:requests', label: t('admin.pendingRequests'), section: t('palette.pages'), context: t('nav.groups.admin'), icon: ClipboardList, run: () => router.push('/admin/requests') })
  }

  const actions: PaletteEntry[] = []
  if (authStore.hasRole('member')) {
    actions.push({ id: 'action:create-net', label: t('palette.createNet'), section: t('palette.actions'), icon: Radio, run: () => router.push('/nets?create=1') })
  }
  if (authStore.hasOperator) {
    actions.push({ id: 'action:add-logbook', label: t('palette.addLogbookEntry'), section: t('palette.actions'), icon: BookOpen, run: () => router.push('/logbook?create=1') })
  }
  actions.push({ id: 'action:feedback', label: t('feedback.openSheet'), section: t('palette.actions'), icon: Search, run: () => feedbackStore.openSheet() })
  actions.push({ id: 'action:help', label: t('nav.help'), section: t('palette.actions'), icon: CircleHelp, run: () => window.open(HELP_URL, '_blank', 'noopener,noreferrer') })

  const settings: PaletteEntry[] = [
    { id: 'setting:theme', label: t('nav.p4.theme'), section: t('palette.settings'), icon: themeStore.mode === 'light' ? Sun : themeStore.mode === 'dark' ? Moon : SunMoon, run: () => themeStore.cycleMode() },
    { id: 'setting:locale', label: t('nav.p4.language'), section: t('palette.settings'), icon: Languages, run: () => localeStore.setMode(localeStore.getEffectiveLocale() === 'tr' ? 'en' : 'tr') },
    { id: 'setting:transparency', label: t('appearance.transparency'), section: t('palette.settings'), icon: Waves, run: () => themeStore.setTransparency(themeStore.transparency === 'auto' ? 'off' : 'auto') },
  ]
  if (authStore.isAuthenticated) {
    settings.push({ id: 'setting:logout', label: t('auth.logout'), section: t('palette.settings'), icon: LogOut, run: logout })
  }
  return [...pages, ...actions, ...settings]
})

const filteredEntries = computed(() => rankPaletteMatches(entries.value, query.value, (entry) => entry.label))
const groupedEntries = computed(() => {
  const groups = new Map<string, PaletteEntry[]>()
  for (const entry of filteredEntries.value) {
    const group = groups.get(entry.section) ?? []
    group.push(entry)
    groups.set(entry.section, group)
  }
  return [...groups].map(([label, items]) => ({ label, items }))
})


watch(palette.isOpen, (open) => {
  query.value = ''
  selected.value = ''
  if (open) requestAnimationFrame(() => searchInput.value?.focus())
})

function isModalOpenOutsidePalette(): boolean {
  return [...document.querySelectorAll<HTMLElement>('[role="dialog"]')]
    .some((dialog) => !dialog.closest('[data-command-palette]'))
}

function onGlobalKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    if (isModalOpenOutsidePalette()) return
    event.preventDefault()
    if (palette.isOpen.value) palette.close()
    else palette.open()
  }
}

function onSearchKeydown(event: KeyboardEvent) {
  const options = document.querySelectorAll<HTMLElement>('[data-command-palette] [role="option"]')
  if (event.key === 'Enter') {
    const target = options.item(0)
    if (target) {
      event.preventDefault()
      target.click()
    }
    return
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  const target = event.key === 'ArrowDown' ? options.item(0) : options.item(options.length - 1)
  if (target) {
    event.preventDefault()
    target.focus()
  }
}

function onSelect(value: unknown) {
  if (typeof value !== 'string') return
  const entry = entries.value.find((candidate) => candidate.id === value)
  if (!entry) return
  palette.close()
  void entry.run()
}

async function logout() {
  palette.close()
  await authStore.logout()
  await router.push('/login')
}

onMounted(() => window.addEventListener('keydown', onGlobalKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onGlobalKeydown))
</script>

<template>
  <DialogRoot :open="palette.isOpen.value" @update:open="(open) => open ? palette.open() : palette.close()">
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-black/20 motion-reduce:animate-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
      <DialogContent
        data-command-palette
        :aria-describedby="undefined"
        :class="[
          'trac-glass fixed z-50 flex flex-col overflow-hidden border p-0 shadow-md outline-none motion-reduce:animate-none',
          'inset-0 h-dvh w-full rounded-none pt-[env(safe-area-inset-top,0px)] lg:inset-x-auto lg:left-1/2 lg:right-auto lg:top-24 lg:h-auto lg:max-h-[min(70vh,38rem)] lg:w-[calc(100%-2rem)] lg:max-w-xl lg:-translate-x-1/2 lg:rounded-xl',
        ]"
        @escape-key-down="palette.close()"
        @open-auto-focus="(event) => event.preventDefault()"
      >
        <DialogTitle class="sr-only">{{ t('nav.p5.searchTitle') }}</DialogTitle>
        <DialogDescription class="sr-only">{{ t('nav.searchPlaceholder') }}</DialogDescription>
        <div class="flex shrink-0 items-center gap-3 border-b px-4 py-3 lg:px-5">
          <Search class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            ref="searchInput"
            v-model="query"
            type="search"
            :placeholder="t('nav.searchPlaceholder')"
            :aria-label="t('nav.searchPlaceholder')"
            class="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
            autocomplete="off"
            @keydown="onSearchKeydown"
          />
          <Button variant="outline" size="sm" class="lg:hidden" @click="palette.close()">
            {{ t('common.close') }}
          </Button>
          <kbd class="hidden rounded border bg-muted px-1.5 py-0.5 text-xs text-muted-foreground lg:inline">{{ shortcut }}</kbd>
        </div>

        <ListboxRoot v-model="selected" class="min-h-0 flex-1" @update:model-value="onSelect">
          <ListboxContent class="max-h-full overflow-y-auto p-2 outline-none">
            <template v-if="groupedEntries.length">
              <section v-for="group in groupedEntries" :key="group.label" class="py-1">
                <p class="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{{ group.label }}</p>
                <ListboxItem
                  v-for="entry in group.items"
                  :key="entry.id"
                  :value="entry.id"
                  class="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-sm outline-none data-[highlighted]:bg-primary/12 data-[highlighted]:text-foreground"
                >
                  <component :is="entry.icon" class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span class="min-w-0 flex-1 truncate">{{ entry.label }}</span>
                  <span v-if="entry.context" class="shrink-0 text-xs text-muted-foreground">{{ entry.context }}</span>
                  <span v-else-if="entry.id === 'setting:theme'" class="shrink-0 text-xs text-muted-foreground">{{ t(`theme.${themeStore.mode}`) }}</span>
                  <span v-else-if="entry.id === 'setting:locale'" class="shrink-0 text-xs text-muted-foreground">{{ localeStore.getEffectiveLocale().toUpperCase() }}</span>
                  <span v-else-if="entry.id === 'setting:transparency'" class="shrink-0 text-xs text-muted-foreground">{{ t(`appearance.${themeStore.transparency}`) }}</span>
                  <CornerDownLeft v-if="selected === entry.id" class="size-3.5 text-muted-foreground" aria-hidden="true" />
                </ListboxItem>
              </section>
            </template>
            <p v-else class="px-3 py-10 text-center text-sm text-muted-foreground">{{ t('common.noResults') }}</p>
          </ListboxContent>
        </ListboxRoot>

        <footer v-if="filteredEntries.length" class="hidden shrink-0 items-center gap-4 border-t px-4 py-2 text-xs text-muted-foreground lg:flex lg:px-5">
          <span class="flex items-center gap-1"><kbd class="rounded border bg-muted px-1">↑</kbd><kbd class="rounded border bg-muted px-1">↓</kbd> {{ t('palette.hintMove') }}</span>
          <span class="flex items-center gap-1"><kbd class="rounded border bg-muted px-1">↵</kbd> {{ t('palette.hintOpen') }}</span>
          <span class="ml-auto flex items-center gap-1"><kbd class="rounded border bg-muted px-1">Esc</kbd> {{ t('palette.hintClose') }}</span>
        </footer>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
