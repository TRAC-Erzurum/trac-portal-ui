<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ChevronRight } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { useNavItems } from '@/composables/useNavItems'

/** Top-bar breadcrumb: navigation group, parent route (`meta.parent`), then the current page. */
const props = defineProps<{
  currentLabel?: string
}>()

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { sectionFor } = useNavItems()
const authStore = useAuthStore()

const parent = computed(() => {
  const name = route.meta.parent
  const record = name ? router.getRoutes().find((r) => r.name === name) : undefined
  if (!name || !record) return null
  // Pass the current params only when the parent path uses them (e.g. `/operators/:id`).
  const params = record.path.includes(':') ? route.params : {}
  const parentRoute = router.resolve({ name, params })
  // No link to a parent the viewer may not open (a guest on the own profile).
  if (parentRoute.meta.minRole && !authStore.hasRole(parentRoute.meta.minRole)) return null
  const titleKey = parentRoute.meta.titleKey
  return {
    to: parentRoute.fullPath,
    label: titleKey ? t(titleKey) : ''
  }
})

/** The route's own section; a detail route outside every section takes its parent's. */
const groupLabel = computed(() => {
  const section = sectionFor(route.path) ?? (parent.value ? sectionFor(parent.value.to) : undefined)
  return section ? t(`nav.groups.${section.group}`) : ''
})

const currentLabel = computed(() => {
  if (props.currentLabel) return props.currentLabel
  return route.meta.titleKey ? t(route.meta.titleKey) : ''
})
</script>

<template>
  <nav :aria-label="t('nav.breadcrumb')" class="flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
    <template v-if="groupLabel">
      <span class="shrink-0 whitespace-nowrap">{{ groupLabel }}</span>
      <ChevronRight class="size-4 shrink-0" aria-hidden="true" />
    </template>
    <template v-if="parent">
      <router-link :to="parent.to" class="shrink-0 whitespace-nowrap hover:text-foreground transition-colors">
        {{ parent.label }}
      </router-link>
      <ChevronRight class="size-4 shrink-0" aria-hidden="true" />
    </template>
    <span class="min-w-0 truncate text-foreground" aria-current="page">{{ currentLabel }}</span>
  </nav>
</template>
