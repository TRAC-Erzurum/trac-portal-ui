<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormat } from '@/composables'
import { toast } from 'vue-sonner'
import { Download } from 'lucide-vue-next'
import { EmptyState } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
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
      <Skeleton v-for="i in 2" :key="i" class="h-16 rounded-lg" />
    </template>
    <EmptyState v-else-if="loadFailed" compact variant="error" @retry="load" />
    <EmptyState v-else-if="awards.length === 0" compact :message="t('contests.noAwards')" />
    <div v-for="award in awards" :key="award.id" class="flex items-center justify-between gap-2 rounded-lg border p-3">
      <div class="min-w-0">
        <p class="text-sm font-medium truncate">{{ award.contestName }}</p>
        <p class="text-xs text-muted-foreground mt-0.5">
          {{ contestPeriodLabel(award.periodKey, t, (d) => monthYear(d, { utc: true })) }} · {{ award.type === 'RANK' ? `${t('contests.awardTypeRank')}: ${award.rank}` : t('contests.awardTypeThreshold') }} · {{ t('contests.score') }}: {{ award.score }} · {{ t('contests.serial') }}: {{ award.serial }}
        </p>
      </div>
      <Button v-if="award.canDownload" variant="outline" size="sm" :disabled="downloadingId === award.id" @click="download(award)">
        <Download class="size-4" />
        {{ t('contests.download') }}
      </Button>
    </div>
  </div>
</template>
