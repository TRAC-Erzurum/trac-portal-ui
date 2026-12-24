<!-- Awards on another operator's card; own awards stay in the Sertifikalar tab. -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Award } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import CertificateViewer from '@/components/certificates/CertificateViewer.vue'
import SectionHeader from '@/components/shared/SectionHeader.vue'
import CardRow from './CardRow.vue'
import { useContestAwardDownload } from '@/composables/useContestAwardDownload'
import { useFormat } from '@/composables/useFormat'
import type { CertificatePreviewData } from '@/composables/useCertificateAssets'
import { api } from '@/lib/api'
import { contestPeriodLabel } from '@/lib/contest-period'
import type { ContestAward } from '@/types/contest'

const props = defineProps<{ awards: ContestAward[] }>()

const { t } = useI18n()
const { monthYear } = useFormat()
const router = useRouter()
const { downloadingId, download } = useContestAwardDownload()

const viewerAward = ref<ContestAward | null>(null)
const preview = ref<CertificatePreviewData | null>(null)
const isLoadingPreview = ref(false)

const awardTitle = (award: ContestAward) =>
  `${award.contestName} · ${award.type === 'RANK' ? `${award.rank}. ${t('contests.awardTypeRank')}` : t('contests.awardTypeThreshold')}`
const periodLabel = (award: ContestAward) =>
  contestPeriodLabel(award.periodKey, t, (d) => monthYear(d, { utc: true }))

const viewerCertificate = computed(() =>
  viewerAward.value
    ? { netName: awardTitle(viewerAward.value), netDate: periodLabel(viewerAward.value), branchName: '' }
    : null,
)

async function open(award: ContestAward) {
  viewerAward.value = award
  preview.value = null
  isLoadingPreview.value = true
  let data: CertificatePreviewData | null = null
  try {
    data = await api.get<CertificatePreviewData | null>(`/contest-awards/${award.id}/preview-data`)
  } catch {
    // The viewer shows its own "no preview" state and keeps the download button.
  }
  if (viewerAward.value?.id !== award.id) return
  preview.value = data
  isLoadingPreview.value = false
}

const goToContest = (contestId: string) => router.push({ name: 'contest-detail', params: { id: contestId } })
</script>

<template>
  <Card v-if="props.awards.length" as="section">
    <SectionHeader :title="t('stats.awards.title')" class="mb-0" />
    <ul>
      <CardRow v-for="award in props.awards" :key="award.id" :value="awardTitle(award)" :sub="periodLabel(award)">
        <template v-if="award.canDownload" #default>
          <Button variant="outline" size="sm" @click="open(award)">
            <Award class="size-4" aria-hidden="true" />
            {{ t('stats.awards.certificate') }}
          </Button>
        </template>
      </CardRow>
    </ul>
    <CertificateViewer
      :open="!!viewerAward"
      :certificate="viewerCertificate"
      :preview="preview"
      :contest-id="viewerAward?.contestId"
      :is-loading="isLoadingPreview"
      :is-downloading="downloadingId === viewerAward?.id"
      @update:open="(value) => !value && (viewerAward = null)"
      @download="viewerAward && download(viewerAward)"
      @view-contest="viewerAward && goToContest(viewerAward.contestId)"
    />
  </Card>
</template>
