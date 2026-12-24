<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ChevronsUpDown, IdCard, LogOut, UserCircle } from 'lucide-vue-next'
import SegmentedControl from '@/components/shared/SegmentedControl.vue'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { UserAvatar } from '@/components/ui/user-avatar'
import { useAuthStore } from '@/stores/auth'
import { useLocaleStore, type EffectiveLocale } from '@/stores/locale'
import { useThemeStore, type ThemeMode, type Transparency } from '@/stores/theme'

const props = withDefaults(
  defineProps<{
    collapsed?: boolean
    open?: boolean
  }>(),
  {
    collapsed: false,
    open: undefined,
  },
)

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const { t } = useI18n()
const router = useRouter()
const authStore = useAuthStore()
const localeStore = useLocaleStore()
const themeStore = useThemeStore()

const internalOpen = ref(false)
const menuOpen = computed({
  get: () => props.open ?? internalOpen.value,
  set: (value: boolean) => {
    internalOpen.value = value
    emit('update:open', value)
  },
})

const themeLabelId = useId()
const localeLabelId = useId()
const transparencyLabelId = useId()

const primaryLabel = computed(() => {
  const user = authStore.user
  if (!user) return ''
  return user.fullName || user.callSign || user.email
})

const secondaryLabel = computed(() => {
  const user = authStore.user
  if (!user) return ''
  if (user.callSign && user.fullName) return user.callSign
  if (user.fullName || user.callSign) return user.email
  return ''
})

const secondaryIsCallSign = computed(
  () => !!(authStore.user?.callSign && authStore.user?.fullName),
)

const themeMode = computed({
  get: () => themeStore.mode,
  set: (value: ThemeMode) => themeStore.setMode(value),
})

const effectiveLocale = computed({
  get: () => localeStore.getEffectiveLocale(),
  set: (value: EffectiveLocale) => localeStore.setMode(value),
})

const transparency = computed({
  get: () => themeStore.transparency,
  set: (value: Transparency) => themeStore.setTransparency(value),
})

const themeOptions = computed(() => [
  { value: 'light' as ThemeMode, label: t('theme.light') },
  { value: 'dark' as ThemeMode, label: t('theme.dark') },
  { value: 'system' as ThemeMode, label: t('theme.system') },
])

const localeOptions = computed(() => [
  { value: 'tr' as EffectiveLocale, label: t('nav.p3.langTr') },
  { value: 'en' as EffectiveLocale, label: t('nav.p3.langEn') },
])

const transparencyOptions = computed(() => [
  { value: 'auto' as Transparency, label: t('appearance.auto') },
  { value: 'off' as Transparency, label: t('appearance.off') },
])

function handleAccountClick() {
  router.push('/account')
}

async function handleLogout() {
  await authStore.logout()
  router.push('/')
}

/**
 * Steps ArrowUp/ArrowDown across menu items and segmented controls without letting
 * RadioGroupItem's window keydown listener auto-select options on vertical navigation.
 */
function handleMenuKeydown(event: KeyboardEvent) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  const content = event.currentTarget as HTMLElement | null
  if (!content) return

  const elements = Array.from(
    content.querySelectorAll<HTMLElement>('[role="menuitem"]:not([data-disabled]), [role="radiogroup"]'),
  )
  const stops: HTMLElement[] = []
  for (const el of elements) {
    if (el.getAttribute('role') === 'radiogroup') {
      const target =
        el.querySelector<HTMLElement>('[role="radio"][data-state="checked"]') ??
        el.querySelector<HTMLElement>('[role="radio"]:not([data-disabled])')
      if (target) stops.push(target)
    } else {
      stops.push(el)
    }
  }
  if (!stops.length) return

  event.preventDefault()
  event.stopPropagation()

  const active = document.activeElement as HTMLElement | null
  const currentIndex = stops.findIndex(
    (stop) => stop === active || stop.closest('[role="radiogroup"]')?.contains(active),
  )
  const delta = event.key === 'ArrowDown' ? 1 : -1
  const nextIndex =
    currentIndex === -1
      ? event.key === 'ArrowDown'
        ? 0
        : stops.length - 1
      : (currentIndex + delta + stops.length) % stops.length
  stops[nextIndex]?.focus({ preventScroll: true })
}
</script>

<template>
  <DropdownMenu v-model:open="menuOpen">
    <DropdownMenuTrigger as-child>
      <button
        type="button"
        :aria-label="props.collapsed ? primaryLabel || t('nav.account') : undefined"
        :class="[
          'flex w-full items-center gap-2.5 rounded-lg text-left transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
          props.collapsed
            ? 'justify-center p-1.5 hover:bg-sidebar-accent'
            : 'border bg-background p-2 hover:bg-accent/50',
        ]"
      >
        <UserAvatar :picture="authStore.user?.picture" class="size-8 shrink-0" />
        <template v-if="!props.collapsed">
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium leading-tight text-foreground">
              {{ primaryLabel }}
            </p>
            <p
              v-if="secondaryLabel"
              :class="[
                'truncate text-xs text-muted-foreground',
                secondaryIsCallSign && 'font-mono',
              ]"
            >
              {{ secondaryLabel }}
            </p>
          </div>
          <ChevronsUpDown class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </template>
      </button>
    </DropdownMenuTrigger>

    <DropdownMenuContent
      side="top"
      align="start"
      :side-offset="8"
      class="w-72"
      @keydown.capture="handleMenuKeydown"
    >
      <DropdownMenuLabel class="font-normal">
        <div class="flex flex-col space-y-0.5">
          <p class="truncate text-sm font-medium">
            <template v-if="authStore.user?.fullName && authStore.user?.callSign">
              {{ authStore.user.fullName }} · <span class="font-mono">{{ authStore.user.callSign }}</span>
            </template>
            <template v-else-if="authStore.user?.callSign">
              <span class="font-mono">{{ authStore.user.callSign }}</span>
            </template>
            <template v-else>
              {{ authStore.user?.fullName || authStore.user?.email }}
            </template>
          </p>
          <p
            v-if="authStore.user?.email && (authStore.user?.fullName || authStore.user?.callSign)"
            class="truncate text-xs text-muted-foreground"
          >
            {{ authStore.user.email }}
          </p>
        </div>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem
        v-if="authStore.user?.operator?.id"
        class="cursor-pointer"
        @select="router.push(`/operators/${authStore.user?.operator?.id}`)"
      >
        <IdCard class="size-4" aria-hidden="true" />
        <span>{{ t('nav.myProfile') }}</span>
      </DropdownMenuItem>
      <DropdownMenuItem class="cursor-pointer" @select="handleAccountClick">
        <UserCircle class="size-4" aria-hidden="true" />
        <span>{{ t('nav.account') }}</span>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <div class="space-y-2.5 px-2 py-1.5">
        <div class="space-y-1">
          <span :id="themeLabelId" class="block text-xs font-medium text-muted-foreground">
            {{ t('nav.p3.theme') }}
          </span>
          <SegmentedControl
            v-model="themeMode"
            :options="themeOptions"
            :aria-labelledby="themeLabelId"
          />
        </div>
        <div class="space-y-1">
          <span :id="localeLabelId" class="block text-xs font-medium text-muted-foreground">
            {{ t('nav.p3.language') }}
          </span>
          <SegmentedControl
            v-model="effectiveLocale"
            :options="localeOptions"
            :aria-labelledby="localeLabelId"
          />
        </div>
        <div class="space-y-1">
          <span :id="transparencyLabelId" class="block text-xs font-medium text-muted-foreground">
            {{ t('appearance.transparency') }}
          </span>
          <SegmentedControl
            v-model="transparency"
            :options="transparencyOptions"
            :aria-labelledby="transparencyLabelId"
          />
        </div>
      </div>
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" class="cursor-pointer" @select="handleLogout">
        <LogOut class="size-4" aria-hidden="true" />
        <span>{{ t('auth.logout') }}</span>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
