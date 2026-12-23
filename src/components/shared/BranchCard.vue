<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { Building2, ChevronRight } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import StatusBadge from '@/components/shared/StatusBadge.vue'

interface BranchCallSign {
  id: string
  callSign: string
  isDefault: boolean
}

interface Props {
  id: string
  name: string
  type: 'branch' | 'representative'
  isHeadquarters: boolean
  isActive: boolean
  callSigns: BranchCallSign[]
}

const props = defineProps<Props>()

const { t } = useI18n()
const detailLink = computed(() => `/branches/${props.id}`)

const allCallSigns = computed(() => {
  if (props.callSigns.length === 0) return '-'
  return props.callSigns.map(cs => cs.callSign).join('  ') // double space as separator
})

const typeLabel = computed(() => {
  return props.type === 'branch' ? t('branches.typeBranch') : t('branches.typeRepresentative')
})

// Purple is a category color, not a status: no token keeps representatives apart from
// headquarters (primary) and branches (info).
// eslint-disable-next-line better-tailwindcss/no-restricted-classes -- category hue without a token
const REPRESENTATIVE_BADGE_CLASS = 'bg-purple-500/20 text-purple-700 dark:text-purple-400'
</script>

<template>
  <Card
    class="w-full"
    :class="!isActive
      ? 'border-destructive/30 bg-destructive/5 opacity-60'
      : isHeadquarters
        ? 'border-primary/30 bg-primary/5'
        : ''"
  >
    <div class="flex items-start gap-3 flex-1 min-w-0">
      <div class="mt-0.5 flex-shrink-0">
        <Building2 
          class="h-5 w-5 transition-colors"
          :class="isActive ? 'text-muted-foreground' : 'text-destructive/60'" 
        />
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex items-start justify-between gap-2">
          <RouterLink
            :to="detailLink"
            class="truncate rounded-sm font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            :class="!isActive && 'line-through text-muted-foreground'"
          >
            {{ name }}
          </RouterLink>
          <div class="flex items-center gap-1.5 flex-shrink-0">
            <StatusBadge v-if="!isActive" tone="danger" size="sm">{{ t('branches.deleted') }}</StatusBadge>
            <StatusBadge v-else-if="isHeadquarters" tone="primary" size="sm">{{ t('branches.headquarters') }}</StatusBadge>
            <StatusBadge v-else-if="type === 'branch'" tone="info" size="sm">{{ typeLabel }}</StatusBadge>
            <StatusBadge v-else size="sm" :class="REPRESENTATIVE_BADGE_CLASS">{{ typeLabel }}</StatusBadge>
          </div>
        </div>
        <p v-if="!isHeadquarters" class="text-sm text-muted-foreground mt-1 truncate">
          {{ allCallSigns }}
        </p>
      </div>
    </div>
    <div class="mt-auto flex items-center justify-end gap-1 pt-1.5 pb-0 border-t">
      <slot name="actions" />
      <Button as-child variant="outline" size="sm" class="h-7 px-2 text-3xs">
        <RouterLink :to="detailLink">
          <ChevronRight class="h-3.5 w-3.5 mr-1.5" />
          {{ t('common.detail') }}
        </RouterLink>
      </Button>
    </div>
  </Card>
</template>
