import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore, type UserRole } from '@/stores/auth'
import { toast } from 'vue-sonner'
import { i18n } from '@/i18n'
import { takePostLoginRedirect } from '@/lib/post-login-redirect'

const BASE_TITLE = 'TRAC Portal'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    guestOnly?: boolean
    minRole?: UserRole
    /** `:id` is an operator: volunteers may open any, everyone else only their own. */
    ownOrVolunteer?: boolean
    /** Talep kuyruğu: sistem yöneticisi, `User.role === 'admin'` veya şube yöneticisi/başkan */
    requiresRequestQueueAccess?: boolean
    forceChangePassword?: boolean
    /** i18n key for document title (tab). Rendered as "TRAC Portal | {t(titleKey)}" */
    titleKey?: string
    /** Parent route name. A route with a parent is a detail page and shows the breadcrumb (D37). */
    parent?: string
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior(to, from, savedPosition) {
    const queryOnly =
      to.path === from.path && to.hash === from.hash && JSON.stringify(to.query) !== JSON.stringify(from.query)
    if (queryOnly) return savedPosition ?? false
    // App pages scroll inside `#app-main` (see AppLayout); public pages scroll the window.
    document.getElementById('app-main')?.scrollTo({ top: 0 })
    return savedPosition ?? { top: 0 }
  },
  routes: [
    {
      path: '/',
      name: 'landing',
      component: () => import('@/pages/LandingPage.vue'),
      meta: { requiresAuth: false, guestOnly: true, titleKey: 'nav.home' }
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/pages/auth/LoginPage.vue'),
      meta: { requiresAuth: false, guestOnly: true, titleKey: 'auth.login' }
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('@/pages/auth/RegisterPage.vue'),
      meta: { requiresAuth: false, guestOnly: true, titleKey: 'auth.register' }
    },
    {
      path: '/forgot-password',
      name: 'forgot-password',
      component: () => import('@/pages/auth/ForgotPasswordPage.vue'),
      meta: { requiresAuth: false, guestOnly: true, titleKey: 'auth.forgotPasswordTitle' }
    },
    {
      path: '/register/complete-sso',
      name: 'complete-sso-registration',
      component: () => import('@/pages/auth/CompleteSsoRegistrationPage.vue'),
      meta: { requiresAuth: false, titleKey: 'auth.completeSsoTitle' }
    },
    {
      path: '/login/google-link',
      name: 'google-link',
      component: () => import('@/pages/auth/GoogleLinkPage.vue'),
      meta: { requiresAuth: false, titleKey: 'auth.googleLinkTitle' }
    },
    {
      path: '/change-password',
      name: 'force-change-password',
      component: () => import('@/pages/auth/ForceChangePasswordPage.vue'),
      meta: { requiresAuth: true, forceChangePassword: true, titleKey: 'auth.changePassword' }
    },
    {
      path: '/dashboard',
      name: 'dashboard',
      component: () => import('@/pages/dashboard/DashboardPage.vue'),
      meta: { requiresAuth: true, titleKey: 'nav.dashboard' }
    },
    {
      // Old İstatistiklerim links lead to the own Operatör kartı.
      path: '/insights',
      component: { render: () => null },
      meta: { requiresAuth: true },
      beforeEnter: () => {
        const operatorId = useAuthStore().user?.operator?.id
        return operatorId ? `/operators/${operatorId}` : '/dashboard'
      }
    },
    {
      path: '/nets',
      name: 'nets',
      component: () => import('@/pages/nets/NetsPage.vue'),
      meta: { requiresAuth: true, minRole: 'volunteer', titleKey: 'nav.nets' }
    },
    {
      path: '/nets/:id',
      name: 'net-detail',
      component: () => import('@/pages/nets/NetDetailPage.vue'),
      meta: { requiresAuth: true, minRole: 'volunteer', titleKey: 'nav.nets', parent: 'nets' }
    },
    {
      path: '/operators',
      name: 'operators',
      component: () => import('@/pages/operators/OperatorsPage.vue'),
      meta: { requiresAuth: true, minRole: 'volunteer', titleKey: 'nav.operators' }
    },
    {
      path: '/operators/:id',
      name: 'profile',
      component: () => import('@/pages/operators/ProfilePage.vue'),
      meta: { requiresAuth: true, ownOrVolunteer: true, titleKey: 'operators.profile', parent: 'operators' }
    },
    {
      path: '/certificates',
      name: 'certificates',
      component: () => import('@/pages/certificates/CertificatesPage.vue'),
      meta: { requiresAuth: true, minRole: 'volunteer', titleKey: 'nav.certificates' }
    },
    {
      path: '/account',
      name: 'account',
      component: () => import('@/pages/account/AccountPage.vue'),
      meta: { requiresAuth: true, titleKey: 'nav.account' }
    },
    {
      path: '/logbook',
      name: 'logbook',
      component: () => import('@/pages/logbook/LogbookPage.vue'),
      meta: { requiresAuth: true, titleKey: 'nav.logbook' }
    },
    {
      path: '/contests',
      name: 'contests',
      component: () => import('@/pages/contests/ContestsPage.vue'),
      meta: { requiresAuth: true, titleKey: 'nav.contests' }
    },
    {
      path: '/contests/:id',
      name: 'contest-detail',
      component: () => import('@/pages/contests/ContestDetailPage.vue'),
      meta: { requiresAuth: true, titleKey: 'nav.contests', parent: 'contests' }
    },
    {
      path: '/branches',
      name: 'branches',
      component: () => import('@/pages/branches/BranchesPage.vue'),
      meta: { requiresAuth: true, minRole: 'volunteer', titleKey: 'nav.branches' }
    },
    {
      path: '/branches/:id',
      name: 'branch-detail',
      component: () => import('@/pages/branches/BranchDetailPage.vue'),
      meta: { requiresAuth: true, minRole: 'volunteer', titleKey: 'branches.typeBranch', parent: 'branches' }
    },
    {
      path: '/communication-channels',
      name: 'communicationChannels',
      component: () => import('@/pages/communication-channels/CommunicationChannelsPage.vue'),
      meta: { requiresAuth: false, titleKey: 'nav.communicationChannels' }
    },
    {
      path: '/disasters',
      name: 'disasters',
      component: () => import('@/pages/disasters/DisastersPage.vue'),
      meta: { requiresAuth: true, minRole: 'guest', titleKey: 'nav.disasters' }
    },
    {
      path: '/disasters/:id',
      name: 'disaster-detail',
      component: () => import('@/pages/disasters/DisasterDetailPage.vue'),
      meta: { requiresAuth: true, minRole: 'guest', titleKey: 'nav.disasters', parent: 'disasters' }
    },
    {
      path: '/admin/requests',
      name: 'admin-requests',
      component: () => import('@/pages/admin/AdminRequestsPage.vue'),
      meta: {
        requiresAuth: true,
        minRole: 'volunteer',
        requiresRequestQueueAccess: true,
        titleKey: 'admin.pendingRequests'
      }
    },
    {
      path: '/operators/:id/inventory',
      name: 'operator-inventory',
      component: () => import('@/pages/operators/OperatorInventoryPage.vue'),
      meta: { requiresAuth: true, minRole: 'volunteer' as UserRole, titleKey: 'inventory.operatorInventory', parent: 'profile' }
    },
    {
      path: '/branches/:id/inventory',
      name: 'branch-inventory',
      component: () => import('@/pages/branches/BranchInventoryPage.vue'),
      meta: { requiresAuth: true, minRole: 'volunteer' as UserRole, titleKey: 'inventory.branchInventory', parent: 'branch-detail' }
    },
    {
      path: '/admin/inventory',
      name: 'admin-inventory',
      component: () => import('@/pages/admin/InventoryAdminPage.vue'),
      meta: { requiresAuth: true, minRole: 'super_admin' as UserRole, titleKey: 'inventory.inventoryManagement' }
    },
    {
      path: '/admin/users',
      name: 'admin-users',
      component: () => import('@/pages/admin/UsersPage.vue'),
      meta: { requiresAuth: true, minRole: 'super_admin' as UserRole, titleKey: 'nav.userManagement' }
    },
    {
      path: '/admin/oidc-clients',
      name: 'admin-oidc-clients',
      component: () => import('@/pages/admin/OidcClientsPage.vue'),
      meta: { requiresAuth: true, minRole: 'super_admin' as UserRole, titleKey: 'nav.oidcClients' }
    },
    {
      path: '/admin/feedback',
      name: 'admin-feedback',
      component: () => import('@/pages/admin/FeedbackAdminPage.vue'),
      meta: { requiresAuth: true, minRole: 'super_admin' as UserRole, titleKey: 'nav.feedback' }
    },
    {
      path: '/admin/feedback/:id',
      name: 'admin-feedback-detail',
      component: () => import('@/pages/admin/FeedbackAdminPage.vue'),
      meta: { requiresAuth: true, minRole: 'super_admin' as UserRole, titleKey: 'feedback.admin.detailTitle', parent: 'admin-feedback' }
    },
    {
      path: '/admin/audit-log',
      name: 'admin-audit-log',
      component: () => import('@/pages/admin/AuditLogPage.vue'),
      meta: { requiresAuth: true, minRole: 'super_admin' as UserRole, titleKey: 'nav.auditLog' }
    },
    {
      path: '/admin/aprs',
      name: 'admin-aprs',
      component: () => import('@/pages/admin/AprsAdminPage.vue'),
      meta: { requiresAuth: true, minRole: 'super_admin' as UserRole, titleKey: 'aprs.title' }
    },
    {
      path: '/oidc/consent',
      name: 'oidc-consent',
      component: () => import('@/pages/oidc/OidcConsentPage.vue'),
      meta: { requiresAuth: true, titleKey: 'oidc.consent.title' }
    },
    {
      path: '/map',
      name: 'map',
      component: () => import('@/pages/MapPage.vue'),
      meta: { requiresAuth: false, titleKey: 'map.title' }
    },
    {
      path: '/share-report/:token',
      name: 'share-report',
      component: () => import('@/pages/ShareReportPage.vue'),
      meta: { requiresAuth: false, titleKey: 'netDetail.shareReport' }
    },
    {
      path: '/privacy',
      name: 'privacy',
      component: () => import('@/pages/PrivacyPage.vue'),
      meta: { requiresAuth: false, titleKey: 'privacy.title' }
    },
    {
      path: '/licenses',
      name: 'licenses',
      component: () => import('@/pages/LicensesPage.vue'),
      meta: { requiresAuth: false, titleKey: 'licenses.title' }
    },
    {
      path: '/403',
      name: 'forbidden',
      component: () => import('@/pages/ForbiddenPage.vue'),
      meta: { requiresAuth: false, titleKey: 'error.forbidden' }
    },
    {
      path: '/500',
      name: 'error',
      component: () => import('@/pages/ErrorPage.vue'),
      meta: { requiresAuth: false, titleKey: 'error.serverError' }
    },
    // Component catalog. `import.meta.env.DEV` is false in a production build, which drops the chunk.
    ...(import.meta.env.DEV
      ? [
          {
            path: '/design-system',
            name: 'design-system',
            component: () => import('@/pages/dev/DesignSystemPage.vue'),
            meta: { requiresAuth: false }
          }
        ]
      : []),
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/pages/NotFoundPage.vue'),
      meta: { titleKey: 'notFound.title' }
    }
  ]
})

router.afterEach((to) => {
  const titleKey = to.meta.titleKey as string | undefined
  document.title = titleKey ? `${BASE_TITLE} | ${i18n.global.t(titleKey)}` : BASE_TITLE
})

router.beforeEach(async (to) => {
  const authStore = useAuthStore()
  const t = i18n.global.t

  if (!authStore.isInitialized) {
    await authStore.initialize()
  }

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (authStore.isAuthenticated && !authStore.isTemporaryPassword) {
    const pending = takePostLoginRedirect()
    if (pending && pending !== to.fullPath) {
      return pending
    }
  }

  if (to.meta.guestOnly && authStore.isAuthenticated) {
    return { name: 'dashboard' }
  }

  if (authStore.isAuthenticated && authStore.isTemporaryPassword) {
    if (!to.meta.forceChangePassword) {
      return { name: 'force-change-password' }
    }
  }

  if (to.meta.forceChangePassword && !authStore.isTemporaryPassword) {
    return { name: 'dashboard' }
  }

  if (to.meta.minRole && authStore.isAuthenticated) {
    if (!authStore.hasRole(to.meta.minRole)) {
      toast.error(t(authStore.guestRestrictionKey))
      return { name: 'dashboard' }
    }
  }

  if (to.meta.ownOrVolunteer && authStore.isAuthenticated) {
    if (!authStore.hasRole('volunteer') && to.params.id !== authStore.user?.operator?.id) {
      toast.error(t(authStore.guestRestrictionKey))
      return { name: 'dashboard' }
    }
  }

  if (to.meta.requiresRequestQueueAccess && authStore.isAuthenticated) {
    if (!authStore.canManageRequestQueues) {
      toast.error(t(authStore.guestRestrictionKey))
      return { name: 'dashboard' }
    }
  }
})

export default router
