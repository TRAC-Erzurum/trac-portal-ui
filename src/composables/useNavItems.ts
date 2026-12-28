import { computed, type Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  Award,
  BookOpen,
  Building2,
  ClipboardList,
  House,
  Inbox,
  KeyRound,
  Map,
  Radio,
  Siren,
  TowerControl,
  Trophy,
  Satellite, ScrollText,
  UserCog,
  Users,
} from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'

export interface NavChild {
  label: string
  route: string
}

export type NavGroupKey = 'general' | 'operations' | 'community' | 'personal' | 'admin'

export interface NavGroup {
  key: NavGroupKey
  label: string
  items: NavItem[]
}

export interface NavItem {
  /** Stable route key, used for pins. */
  key: string
  group: NavGroupKey
  icon: Component
  label: string
  route: string
  /** Guests (role `guest`) may not open it. */
  restricted: boolean
  /** Sub-items, listed under the item. */
  children?: NavChild[]
}

const GROUP_ORDER: NavGroupKey[] = ['general', 'operations', 'community', 'personal', 'admin']

/**
 * App sections, in navigation order. The single source for the sidebar, the menu card,
 * the command palette and the breadcrumb group.
 */
export function useNavItems() {
  const { t } = useI18n()
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const navItems = computed<NavItem[]>(() => {
    const operatorId = authStore.user?.operator?.id

    const items: NavItem[] = [
      { key: 'dashboard', group: 'general', icon: House, label: t('nav.dashboard'), route: '/dashboard', restricted: false },
      { key: 'map', group: 'general', icon: Map, label: t('nav.map'), route: '/map', restricted: false },
      { key: 'nets', group: 'operations', icon: Radio, label: t('nav.nets'), route: '/nets', restricted: true },
      { key: 'contests', group: 'operations', icon: Trophy, label: t('nav.contests'), route: '/contests', restricted: false },
      { key: 'disasters', group: 'operations', icon: Siren, label: t('nav.disasters'), route: '/disasters', restricted: false },
      { key: 'communication-channels', group: 'operations', icon: TowerControl, label: t('nav.communicationChannels'), route: '/communication-channels', restricted: false },
      { key: 'branches', group: 'community', icon: Building2, label: t('nav.branches'), route: '/branches', restricted: true },
      { key: 'operators', group: 'community', icon: Users, label: t('nav.operators'), route: '/operators', restricted: true },
      { key: 'inventory', group: 'personal', icon: ClipboardList, label: t('nav.inventory'), route: `/operators/${operatorId}/inventory`, restricted: true },
      { key: 'certificates', group: 'personal', icon: Award, label: t('nav.certificates'), route: '/certificates', restricted: true },
    ]

    if (operatorId) {
      items.push({ key: 'logbook', group: 'personal', icon: BookOpen, label: t('nav.logbook'), route: '/logbook', restricted: false })
    }

    if (authStore.isSuperAdmin) {
      items.push(
        { key: 'admin-inventory', group: 'admin', icon: ClipboardList, label: t('inventory.inventoryManagement'), route: '/admin/inventory', restricted: false },
        { key: 'admin-users', group: 'admin', icon: UserCog, label: t('nav.userManagement'), route: '/admin/users', restricted: false },
        { key: 'admin-oidc-clients', group: 'admin', icon: KeyRound, label: t('nav.oidcClients'), route: '/admin/oidc-clients', restricted: false },
        { key: 'admin-feedback', group: 'admin', icon: Inbox, label: t('nav.feedback'), route: '/admin/feedback', restricted: false },
        { key: 'admin-aprs', group: 'admin', icon: Satellite, label: t('aprs.title'), route: '/admin/aprs', restricted: false },
        { key: 'admin-audit-log', group: 'admin', icon: ScrollText, label: t('nav.auditLog'), route: '/admin/audit-log', restricted: false },
      )
    }

    return items
  })

  /** Visible items by group; empty groups are omitted. */
  const navGroups = computed<NavGroup[]>(() =>
    GROUP_ORDER.map((key) => ({
      key,
      label: t(`nav.groups.${key}`),
      items: navItems.value.filter((item) => item.group === key && canOpen(item)),
    })).filter((group) => group.items.length > 0),
  )

  function isUnder(path: string, base: string) {
    return path === base || path.startsWith(base + '/')
  }

  /** The section a path belongs to: the item with the longest matching route. */
  function sectionFor(path: string): NavItem | undefined {
    return navItems.value
      .filter((item) => isUnder(path, item.route))
      .sort((a, b) => b.route.length - a.route.length)[0]
  }

  /**
   * Whether the current user may open the item; items they may not open are hidden (D42).
   * Signed-out visitors may open public routes only.
   */
  function canOpen(item: { route: string; restricted?: boolean }) {
    if (!authStore.isAuthenticated) return router.resolve(item.route).meta.requiresAuth === false
    return !(item.restricted && authStore.isGuest)
  }

  /**
   * Active when the current path is the item's route or below it, unless a sub-item or a more
   * specific section matches (your inventory lives under `/operators`).
   */
  function isActive(item: { route: string; children?: NavChild[] }): boolean {
    if (item.children?.some((child) => isActive(child))) return false
    if (!isUnder(route.path, item.route)) return false
    return (sectionFor(route.path)?.route.length ?? 0) <= item.route.length
  }

  return { navItems, navGroups, sectionFor, canOpen, isActive }
}
