<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormat } from '@/composables'
import { toast } from 'vue-sonner'
import { Download } from 'lucide-vue-next'
import { EmptyState, IconButton, ListRow, ListRowSkeleton } from '@/components/shared'
import { translateError } from '@/i18n'
import { api, API_BASE } from '@/lib/api'
import { contestPeriodLabel } from '@/lib/contest-period'
import type { ContestAward } from '@/types/contest'

const props = defineProps<{
  operatorId: string
}>()

const { t } = useI18n()
const { monthYear } = useFormat()

const awards = ref<ContestAward[]>([])
const isLoading = ref(false)
const loadFailed = ref(false)
const downloadingId = ref<string>("")

const load = async () => {
  if (!props.operatorId) return
  isLoading.value = true
  loadFailed.value = false
  try {
    awards.value = await api.get<ContestAward[]>(`/operator/${props.operatorId}/contest-awards`)
  } catch {
    awards.value = []
    loadFailed.value = true
  } finally {
    isLoading.value = false
  }
}

const download = async (award: ContestAward) => {
  if (downloadingId.value) return
  downloadingId.value = award.id
  try {
    const res = await fetch(`${API_BASE}/contest-awards/${award.id}/certificate`, { credentials: 'include' })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error((err as { message?: string }).message || 'error.serverError')
    }
    const blob = await res.blob()
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `${award.serial}.pdf`
    link.click()
    URL.revokeObjectURL(link.href)
    toast.success(t('certificates.downloadSuccess'))
  } catch (e) {
    toast.error(translateError(e instanceof Error ? e.message : 'error.serverError'))
  } finally {
    downloadingId.value = ""
  }
}

onMounted(() => load())
watch(() => props.operatorId, () => load())
</script>

<template>
  <div class="space-y-2">
    <template v-if="isLoading">
      <ListRowSkeleton :count="2" />
    </template>
    <EmptyState v-else-if="loadFailed" compact variant="error" @retry="load" />
    <EmptyState v-else-if="awards.length === 0" compact :message="t('contests.noAwards')" />
    <ListRow
      v-for="award in awards"
      :key="award.id"
      :title="`${award.contestName} · ${award.type === 'RANK' ? `${award.rank}. ${t('contests.awardTypeRank')}` : t('contests.awardTypeThreshold')}`"
      :subtitle="contestPeriodLabel(award.periodKey, t, (d) => monthYear(d, { utc: true }))"
      :fields="[{ label: t('contests.score'), value: award.score, numeric: true, priority: 2 }]"
    >
      <template #actions>
        <IconButton v-if="award.canDownload" :label="t('contests.download')" :disabled="downloadingId === award.id" @click="download(award)">
          <Download class="size-4" />
        </IconButton>
      </template>
    </ListRow>
  </div>
</template>
