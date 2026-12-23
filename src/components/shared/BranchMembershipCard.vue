<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { Building2, ChevronRight, ShieldCheck } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import StatusBadge from '@/components/shared/StatusBadge.vue'
import { roleShowsShield, roleTone } from '@/lib/status-tones'

interface Props {
  branchId: string
  branchName: string
  role: string
  globalRole?: string
}

const props = defineProps<Props>()

const { t } = useI18n()

const badgeRole = computed(() => (props.globalRole === 'super_admin' ? 'super_admin' : props.role))

const detailLink = computed(() => `/branches/${props.branchId}`)
</script>

<template>
  <Card class="w-full">
    <div class="flex items-center gap-3 flex-1 min-w-0">
      <div class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Building2 class="size-5" />
      </div>
      <div class="min-w-0 flex-1">
        <RouterLink
          :to="detailLink"
          class="block truncate rounded-md font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {{ branchName }}
        </RouterLink>
        <div class="flex flex-wrap gap-1 mt-1">
          <StatusBadge :tone="roleTone(badgeRole)">
            <template v-if="roleShowsShield(badgeRole)" #icon><ShieldCheck /></template>
            {{ t(`roles.${badgeRole}`) }}
          </StatusBadge>
        </div>
      </div>
    </div>
    <div class="mt-auto flex items-center justify-end gap-1 pt-1.5 pb-0 border-t">
      <slot name="actions" />
      <Button as-child variant="outline" size="sm" class="h-7 px-2 text-3xs">
        <RouterLink :to="detailLink">
          <ChevronRight class="size-3.5" />
          {{ t('common.detail') }}
        </RouterLink>
      </Button>
    </div>
  </Card>
</template>
