<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ChevronRight } from 'lucide-vue-next'

/**
 * Detail-page breadcrumb, built from route meta: parent route, then the current page.
 * Shown only on routes that set `meta.parent` (D37).
 */
const props = defineProps<{
  currentLabel?: string
}>()

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const parent = computed(() => {
  const name = route.meta.parent
  const record = name ? router.getRoutes().find((r) => r.name === name) : undefined
  if (!name || !record) return null
  // Pass the current params only when the parent path uses them (e.g. `/operators/:id`).
  const params = record.path.includes(':') ? route.params : {}
  const parentRoute = router.resolve({ name, params })
  const titleKey = parentRoute.meta.titleKey
  return {
    to: parentRoute.fullPath,
    label: titleKey ? t(titleKey) : ''
  }
})

const currentLabel = computed(() => {
  if (props.currentLabel) return props.currentLabel
  return route.meta.titleKey ? t(route.meta.titleKey) : ''
})
</script>

<template>
  <nav v-if="parent" :aria-label="t('nav.breadcrumb')" class="flex items-center gap-1 text-xs sm:text-sm text-muted-foreground mb-3 sm:mb-4">
    <router-link :to="parent.to" class="hover:text-foreground transition-colors">
      {{ parent.label }}
    </router-link>
    <ChevronRight v-if="currentLabel" class="size-3.5 shrink-0" aria-hidden="true" />
    <span v-if="currentLabel" class="text-foreground truncate max-w-50 sm:max-w-none" aria-current="page">{{ currentLabel }}</span>
  </nav>
</template>
