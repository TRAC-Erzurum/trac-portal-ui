<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { TowerControl } from 'lucide-vue-next'
import { EmptyState, ListRowSkeleton, SectionHeader } from '@/components/shared'
import ChannelDetailSheet from '@/components/infrastructure/ChannelDetailSheet.vue'
import ChannelRow from '@/components/infrastructure/ChannelRow.vue'
import { api } from '@/lib/api'
import type { CommunicationChannel, CommunicationChannelListResponse } from '@/types/communication-channel'

/**
 * Read-only list of a branch's communication channels on the branch inventory page (#210, D264).
 */
const props = defineProps<{
  branchId: string
  branchName?: string
  branchCity?: string
}>()

const { t } = useI18n()

const channels = ref<CommunicationChannel[]>([])
const isLoading = ref(true)
const failed = ref(false)
const selectedChannel = ref<CommunicationChannel | null>(null)
const isDetailSheetOpen = ref(false)

async function fetchChannels() {
  isLoading.value = true
  failed.value = false
  try {
    const response = await api.get<CommunicationChannelListResponse>(`/branches/${props.branchId}/communication-channel?pageSize=100`)
    channels.value = response.data
  } catch {
    failed.value = true
  } finally {
    isLoading.value = false
  }
}

function openChannel(channel: CommunicationChannel) {
  selectedChannel.value = channel
  isDetailSheetOpen.value = true
}

onMounted(fetchChannels)
</script>

<template>
  <section class="pt-8 pb-16 lg:pb-0" aria-labelledby="branch-channels-heading">
    <SectionHeader as="h2" heading-id="branch-channels-heading" :title="t('communicationChannels.title')" />

    <ListRowSkeleton v-if="isLoading" :count="3" />
    <EmptyState v-else-if="failed" variant="error" @retry="fetchChannels" />
    <EmptyState v-else-if="channels.length === 0" :icon="TowerControl" :message="t('branchChannels.empty')" />
    <div v-else class="@container">
      <ChannelRow
        v-for="channel in channels"
        :key="channel.id"
        :channel="channel"
        :branch-city="branchCity"
        :show-branch="false"
        @select="openChannel"
      />
    </div>

    <ChannelDetailSheet
      v-model:open="isDetailSheetOpen"
      :channel="selectedChannel"
      :branch-name="branchName"
      :branch-city="branchCity"
    />
  </section>
</template>
