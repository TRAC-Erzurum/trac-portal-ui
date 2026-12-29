<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Award } from 'lucide-vue-next'
import { ListRow, RowLinkButton } from '@/components/shared'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { NET_STATUS_TONE } from '@/lib/status-tones'
import type { NetStatus } from '@/types/net'

interface Props {
  id: string
  name: string
  dateTime: string
  branchLabel: string
  attendeeCount: number
  operatorCallSign?: string
  status: NetStatus
  certified?: boolean
}
const props = defineProps<Props>()
const { t } = useI18n()
const status = computed(() => props.status === 'completed' ? [] : [{
  label: t(`list.value.${props.status}`),
  tone: NET_STATUS_TONE[props.status],
}])
</script>

<template>
  <ListRow
    :title="name"
    :subtitle="`${dateTime} · ${branchLabel}`"
    :status="status"
    :fields="[
      { label: t('list.field.attendees'), value: attendeeCount, numeric: true },
      { label: t('list.field.operator'), value: operatorCallSign || '—', priority: 2 },
    ]"
  >
    <template v-if="certified" #title-suffix>
      <Tooltip tap>
        <TooltipTrigger as-child>
          <button
            type="button"
            class="inline-flex shrink-0 rounded-full text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring"
            :aria-label="t('nets.certified')"
          >
            <Award class="size-4" aria-hidden="true" />
          </button>
        </TooltipTrigger>
        <TooltipContent>{{ t('nets.certified') }}</TooltipContent>
      </Tooltip>
    </template>
    <template #actions>
      <RowLinkButton :to="`/nets/${id}`" :label="t('profile.viewNet')" />
    </template>
  </ListRow>
</template>
