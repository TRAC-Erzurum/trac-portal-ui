<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Radio, Share2 } from 'lucide-vue-next'
import { EmptyState, ListRowSkeleton } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import ShareReportSheet from '@/components/nets/ShareReportSheet.vue'
import { useFormat } from '@/composables'
import { useReportShare } from '@/composables/useReportShare'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import type { InactiveMember, LastNet, NetSummary } from '@/types/dashboard'
import DashboardWidget from './widgets/DashboardWidget.vue'
import { useBlockData } from './useBlockData'

const { t } = useI18n()
const { dayWithWeekday, number } = useFormat()
const authStore = useAuthStore()
const inactiveCount = ref(0)

const { data, loading, failed, load } = useBlockData(async () => {
  inactiveCount.value = 0
  const net = await api.get<LastNet | null>('/dashboard/last-net')
  // An empty body comes back as `{}`.
  if (!net?.netId) return null
  const summary = await api.get<NetSummary>(`/net/${net.netId}/summary`)
  if (authStore.canLeadBranch(net.branchId)) {
    try {
      const members = await api.get<InactiveMember[]>(`/branches/${net.branchId}/inactive-members`)
      inactiveCount.value = members.length
    } catch {
      // The inactive member line is an addition for leaders; the block stands without it.
    }
  }
  return { net, summary }
})
if (authStore.isVolunteer) void load()

const net = computed(() => data.value?.net)
const summary = computed(() => data.value?.summary)
const visible = computed(() => authStore.isVolunteer && (loading.value || failed.value || !!data.value))

const action = computed(() =>
  net.value && !loading.value && !failed.value
    ? { to: `/nets/${net.value.netId}`, text: t('home.last.open') }
    : undefined,
)

const subline = computed(() => {
  if (!net.value) return ''
  const minutes = summary.value?.durationMinutes
  return [dayWithWeekday(net.value.startedAt), minutes != null ? t('home.last.minutes', { n: minutes }) : null]
    .filter(Boolean)
    .join(' · ')
})

const fields = computed(() => {
  if (!net.value || !summary.value) return []
  const { attendeeCount, previous, me } = summary.value
  const before = previous[previous.length - 2]
  const diff = before ? attendeeCount - before.attendeeCount : null
  const out = [
    {
      label: t('home.last.attendees'),
      value: diff == null ? `${attendeeCount}` : `${attendeeCount} (${diff < 0 ? '−' : '+'}${Math.abs(diff)})`,
    },
  ]
  if (net.value.districtCount > 0) {
    out.push({ label: t('home.last.districts'), value: number(net.value.districtCount) })
  }
  if (net.value.firstTimerCount > 0) {
    out.push({ label: t('home.last.firstTimers'), value: number(net.value.firstTimerCount) })
  }
  if (me?.position != null) out.push({ label: t('home.last.position'), value: `${me.position}.` })
  if (me?.readability != null && me.signalStrength != null) {
    out.push({ label: t('home.last.report'), value: `${me.readability}${me.signalStrength}` })
  }
  return out
})

const bars = computed(() => {
  const previous = summary.value?.previous ?? []
  if (previous.length < 2) return []
  const max = Math.max(1, ...previous.map((p) => p.attendeeCount))
  return previous.map((p) => ({
    id: p.netId,
    label: t('home.last.bar', { n: p.attendeeCount }),
    height: `${(p.attendeeCount / max) * 100}%`,
    current: p.netId === net.value?.netId,
  }))
})

const { isSharing, shareDialogOpen, shareUrl, shareQrDataUrl, openShareFlow } = useReportShare(
  () => net.value?.netId,
)
</script>

<template>
  <div v-if="visible">
    <DashboardWidget :icon="Radio" :title="t('home.last.title')" :action="action">
      <ListRowSkeleton v-if="loading" :count="3" class="px-2" />
      <EmptyState v-else-if="failed" variant="error" compact @retry="load" />
      <div v-else-if="net" class="space-y-3 p-3">
        <div>
          <p class="font-semibold">{{ net.name }}</p>
          <p class="text-sm text-muted-foreground">{{ subline }}</p>
        </div>

        <dl class="flex flex-wrap gap-x-6 gap-y-2">
          <div v-for="field in fields" :key="field.label">
            <dt class="text-3xs tracking-wide text-muted-foreground uppercase">{{ field.label }}</dt>
            <dd class="text-sm tabular-nums">{{ field.value }}</dd>
          </div>
        </dl>

        <div v-if="bars.length" class="space-y-1.5">
          <ul class="flex h-16 items-end gap-1">
            <li v-for="bar in bars" :key="bar.id" class="flex h-full min-w-0 flex-1 items-end">
              <Tooltip>
                <TooltipTrigger as-child>
                  <span
                    role="img"
                    tabindex="0"
                    :aria-label="bar.label"
                    :class="[
                      'block min-h-0.5 w-full rounded-sm',
                      bar.current ? 'bg-muted-foreground' : 'bg-muted',
                    ]"
                    :style="{ height: bar.height }"
                  />
                </TooltipTrigger>
                <TooltipContent>{{ bar.label }}</TooltipContent>
              </Tooltip>
            </li>
          </ul>
          <p class="text-xs text-muted-foreground">{{ t('home.last.chart', { n: bars.length }) }}</p>
        </div>

        <p v-if="inactiveCount" class="text-sm">
          {{ t('home.last.inactive', { n: inactiveCount }) }}
          <Button as-child variant="link" size="sm">
            <RouterLink :to="`/branches/${net.branchId}?tab=community`">{{ t('home.last.viewMembers') }}</RouterLink>
          </Button>
        </p>

        <Button v-if="net.canManage" variant="outline" size="sm" :disabled="isSharing" @click="openShareFlow">
          <Share2 class="size-4" />
          {{ t('home.last.share') }}
        </Button>
      </div>
    </DashboardWidget>
    <ShareReportSheet
      :open="shareDialogOpen"
      :share-url="shareUrl"
      :share-qr-data-url="shareQrDataUrl"
      @update:open="shareDialogOpen = $event"
    />
  </div>
</template>
