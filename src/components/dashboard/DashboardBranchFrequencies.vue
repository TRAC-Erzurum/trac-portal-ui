<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { TowerControl } from 'lucide-vue-next'
import ChannelDetailSheet from '@/components/infrastructure/ChannelDetailSheet.vue'
import { EmptyState, ListRowSkeleton } from '@/components/shared'
import { api } from '@/lib/api'
import { formatFrequency } from '@/lib/formatters'
import { distanceKm } from '@/lib/maidenhead'
import { useAuthStore } from '@/stores/auth'
import { useBranchStore } from '@/stores/branch'
import type { CommunicationChannel } from '@/types/communication-channel'
import type { FacetedList } from '@/types/facets'
import DashboardWidget from './widgets/DashboardWidget.vue'
import { useBlockData } from './useBlockData'
import { ownPointOf } from '@/lib/own-point'

const MAX_ROWS = 4

const { t } = useI18n()
const authStore = useAuthStore()
const branchStore = useBranchStore()

const branch = computed(() => (authStore.isGuest ? null : branchStore.currentBranch))

const { data, loading, failed, load } = useBlockData(async () => {
  const response = await api.get<FacetedList<CommunicationChannel>>(
    `/branches/${branch.value!.id}/communication-channel?pageNumber=1&pageSize=100`,
  )
  return response.data ?? []
})

if (!authStore.isGuest) void branchStore.fetchUserBranches()
watch(
  () => branch.value?.id,
  (id) => {
    if (id) void load()
  },
  { immediate: true },
)

const channels = computed(() => {
  const rank = (c: CommunicationChannel) => (c.type === 'vhf_uhf_repeater' ? 0 : 1)
  return (data.value ?? [])
    .filter((c) => c.isActive)
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, MAX_ROWS)
})

const city = computed(
  () => (branch.value as { city?: string } | null)?.city ?? channels.value[0]?.branch?.city,
)

const title = computed(() =>
  city.value ? t('home.freq.title', { city: city.value }) : t('home.freq.titlePlain'),
)

function frequencyOf(c: CommunicationChannel) {
  if (c.type === 'aprs') return c.aprsFrequency
  if (c.type === 'vhf_uhf_repeater') return c.txFrequency
  return undefined
}

function toneOf(c: CommunicationChannel) {
  if (c.rxCtcssTone != null) return `${Number(c.rxCtcssTone)} Hz`
  const code = c.rxDcsCode?.trim()
  if (!code) return null
  const polarity = c.rxDcsPolarity?.trim().toUpperCase()
  return `D${code}${polarity === 'N' || polarity === 'I' ? polarity : ''}`
}

function bandOf(c: CommunicationChannel) {
  if (c.type !== 'vhf_uhf_repeater') return null
  const raw = c.rxFrequency ?? c.txFrequency
  if (raw == null) return null
  const freq = Number(raw)
  if (freq >= 144 && freq <= 148) return 'VHF'
  if (freq >= 430 && freq <= 440) return 'UHF'
  return null
}

const rows = computed(() => {
  const own = ownPointOf(authStore.user?.operator)
  return channels.value.map((c) => {
    const frequency = frequencyOf(c)
    const location = c.type === 'aprs' ? 'APRS' : c.location?.trim() || c.echolinkName?.trim()
    const talkgroup = c.repeaterMode === 'digital' ? c.talkgroups?.[0]?.talkgroupId : undefined
    const tone = toneOf(c)
    const km =
      own && c.latitude != null && c.longitude != null
        ? distanceKm(own.lat, own.lng, Number(c.latitude), Number(c.longitude))
        : null
    const parts = [
      talkgroup != null ? t('home.freq.digital', { id: talkgroup }) : bandOf(c),
      c.type === 'echolink' && c.echolinkNode ? t('home.freq.echolink', { node: c.echolinkNode }) : null,
      tone ? t('home.freq.tone', { tone }) : null,
      km != null ? `${km} km` : null,
    ]
    return {
      id: c.id,
      channel: c,
      frequency: formatFrequency(frequency),
      location,
      subline: parts.filter(Boolean).join(' · '),
    }
  })
})

const selectedChannel = ref<CommunicationChannel | null>(null)
const isDetailSheetOpen = ref(false)

function openChannel(channel: CommunicationChannel) {
  selectedChannel.value = channel
  isDetailSheetOpen.value = true
}

const action = computed(() => ({ to: '/communication-channels', text: t('inventory.viewAll') }))
const visible = computed(() => !!branch.value && (loading.value || failed.value || rows.value.length > 0))
</script>

<template>
  <DashboardWidget v-if="visible" :icon="TowerControl" :title="title" :action="action">
    <div class="px-2">
      <ListRowSkeleton v-if="loading" :count="3" />
      <EmptyState v-else-if="failed" variant="error" compact @retry="load" />
      <ul v-else>
        <li v-for="row in rows" :key="row.id" class="border-b border-border last:border-b-0">
          <button
            type="button"
            class="block w-full px-1.5 py-3 text-left hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
            @click="openChannel(row.channel)"
          >
            <span class="block font-semibold">
              <span v-if="row.frequency" class="tabular-nums">{{ row.frequency }}</span>
              <template v-if="row.frequency && row.location"> · </template>
              {{ row.location }}
            </span>
            <span v-if="row.subline" class="block text-sm text-muted-foreground">{{ row.subline }}</span>
          </button>
        </li>
      </ul>
    </div>

    <ChannelDetailSheet
      v-model:open="isDetailSheetOpen"
      :channel="selectedChannel"
      :branch-name="branch?.name"
      :branch-city="city"
      :can-manage="false"
    />
  </DashboardWidget>
</template>
