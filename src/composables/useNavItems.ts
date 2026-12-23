import { computed, type Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Award, BarChart3, Building2, ClipboardList, Map, Radio, Siren, TowerControl, Trophy, Users } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'

export interface NavChild {
  label: string
  route: string
}

export interface NavItem {
  icon: Component
  label: string
  route: string
  /** Guests (role `guest`) may not open it. */
  restricted: boolean
  /** Sub-items, listed under the item. */
  children?: NavChild[]
}

/**
 * App sections, in navigation order. `Sidebar` (wide screens) and `MobileMenuPanel`
 * (narrow screens) both list these items.
 */
export function useNavItems() {
  const { t } = useI18n()
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const navItems = computed<NavItem[]>(() => {
    const operatorId = authStore.user?.operator?.id

    return [
      { icon: BarChart3, label: t('nav.insights'), route: '/insights', restricted: true },
      { icon: ClipboardList, label: t('nav.inventory'), route: `/operators/${operatorId}/inventory`, restricted: true },
      { icon: Award, label: t('nav.certificates'), route: '/certificates', restricted: true },
      { icon: Map, label: t('nav.map'), route: '/map', restricted: false },
      { icon: Siren, label: t('nav.disasters'), route: '/disasters', restricted: false },
      { icon: TowerControl, label: t('nav.communicationChannels'), route: '/communication-channels', restricted: false },
      { icon: Radio, label: t('nav.nets'), route: '/nets', restricted: true },
      { icon: Trophy, label: t('nav.contests'), route: '/contests', restricted: false },
      { icon: Building2, label: t('nav.branches'), route: '/branches', restricted: true },
      { icon: Users, label: t('nav.operators'), route: '/operators', restricted: true },
    ]
  })

  /**
   * Whether the current user may open the item; items they may not open are hidden (D42).
   * Signed-out visitors may open public routes only.
   */
  function canOpen(item: { route: string; restricted?: boolean }) {
    if (!authStore.isAuthenticated) return router.resolve(item.route).meta.requiresAuth === false
    return !(item.restricted && authStore.isGuest)
  }

  /** Active when the current path is the item's route or below it, unless one of its sub-items is active. */
  function isActive(item: { route: string; children?: NavChild[] }): boolean {
    if (item.children?.some((child) => isActive(child))) return false
    return route.path === item.route || route.path.startsWith(item.route + '/')
  }

  return { navItems, canOpen, isActive }
}
