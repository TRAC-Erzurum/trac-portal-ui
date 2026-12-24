<script lang="ts">
import type { CertificatePreviewData } from '@/composables/useCertificateAssets'
import type { ContestAward } from '@/types/contest'

// Previews of parent-held awards, kept so that remounting the list does not request them again.
const previewCache = new WeakMap<ContestAward[], Record<string, CertificatePreviewData | null>>()
</script>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAsyncStaleGuard, useFormat } from '@/composables'
import { toast } from 'vue-sonner'
import { Award, Download, Maximize2, Trophy } from 'lucide-vue-next'
import CertificateFilledPreview from '@/components/certificates/CertificateFilledPreview.vue'
import CertificateViewer from '@/components/certificates/CertificateViewer.vue'
import { EmptyState, IconButton, ListRow, ListRowSkeleton } from '@/components/shared'
import { translateError } from '@/i18n'
import { api, API_BASE } from '@/lib/api'
import { getFilenameFromContentDisposition } from '@/lib/content-disposition'
import { contestPeriodLabel } from '@/lib/contest-period'

const props = defineProps<{
  operatorId: string
  /** The rows continue a certificate list, which owns the empty state */
  continuation?: boolean
  /** Awards already loaded by the parent; when set, the list does not fetch them itself */
  provided?: { items: ContestAward[]; isLoading: boolean; failed: boolean }
}>()

const emit = defineEmits<{
  /** Number of awards once known; `null` while loading */
  loaded: [count: number | null]
  /** Retry of a failed load of `provided` awards */
  retry: []
}>()

const { t } = useI18n()
const { monthYear } = useFormat()
const router = useRouter()

const awards = ref<ContestAward[]>([])
const previews = ref<Record<string, CertificatePreviewData | null>>({})
const isLoading = ref(false)
const isLoadingPreviews = ref(false)
const loadFailed = ref(false)
const downloadingId = ref<string>("")
const viewerAward = ref<ContestAward | null>(null)
const guard = useAsyncStaleGuard()

const awardTitle = (award: ContestAward) =>
  `${award.contestName} · ${award.type === 'RANK' ? `${award.rank}. ${t('contests.awardTypeRank')}` : t('contests.awardTypeThreshold')}`
const periodLabel = (award: ContestAward) =>
  contestPeriodLabel(award.periodKey, t, (d) => monthYear(d, { utc: true }))

const viewerCertificate = computed(() =>
  viewerAward.value
    ? { netName: awardTitle(viewerAward.value), netDate: periodLabel(viewerAward.value), branchName: '' }
    : null,
)

const goToContest = (contestId: string) => {
  router.push({ name: 'contest-detail', params: { id: contestId } })
}

const loadPreviews = async (items: ContestAward[], token: number) => {
  isLoadingPreviews.value = true
  const downloadable = items.filter((award) => award.canDownload)
  const results = await Promise.allSettled(
    downloadable.map((award) => api.get<CertificatePreviewData | null>(`/contest-awards/${award.id}/preview-data`)),
  )
  const loaded = Object.fromEntries(
    downloadable.map((award, index) => {
      const result = results[index]
      return [award.id, result?.status === 'fulfilled' ? result.value : null]
    }),
  )
  // Cached even if the list is gone by now; a failed preview is left out so that it is retried.
  if (props.provided && results.every((result) => result.status === 'fulfilled')) previewCache.set(items, loaded)
  if (!guard.isCurrent(token)) return
  previews.value = loaded
  isLoadingPreviews.value = false
}

const showProvided = () => {
  if (!props.provided) return
  const { items, isLoading: loading, failed } = props.provided
  const token = guard.beginReplace()
  const cached = previewCache.get(items)
  awards.value = items
  isLoading.value = loading
  loadFailed.value = failed
  viewerAward.value = null
  previews.value = cached ?? {}
  isLoadingPreviews.value = false
  if (!cached && !loading && items.length) void loadPreviews(items, token)
}

const load = async () => {
  if (props.provided) return showProvided()
  if (!props.operatorId) return
  const token = guard.beginReplace()
  isLoading.value = true
  loadFailed.value = false
  viewerAward.value = null
  previews.value = {}
  emit('loaded', null)
  try {
    const items = await api.get<ContestAward[]>(`/operator/${props.operatorId}/contest-awards`)
    if (!guard.isCurrent(token)) return
    awards.value = items
    void loadPreviews(items, token)
  } catch {
    if (!guard.isCurrent(token)) return
    awards.value = []
    loadFailed.value = true
  }
  isLoading.value = false
  emit('loaded', awards.value.length)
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
    link.download =
      getFilenameFromContentDisposition(res.headers.get('Content-Disposition')) ?? `${award.serial}.pdf`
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
watch([() => props.provided?.items, () => props.provided?.isLoading, () => props.provided?.failed], showProvided)
</script>

<template>
  <ListRowSkeleton v-if="isLoading" :count="2" media="left" />
  <EmptyState v-else-if="loadFailed" compact variant="error" @retry="provided ? emit('retry') : load()" />
  <EmptyState v-else-if="awards.length === 0 && !continuation" compact :message="t('contests.noAwards')" />
  <div v-else>
    <ListRow
      v-for="award in awards"
      :key="award.id"
      :title="awardTitle(award)"
      :subtitle="periodLabel(award)"
      :fields="[{ label: t('contests.score'), value: award.score, numeric: true, priority: 2 }]"
      :media="{ src: previews[award.id]?.imagePath || '', alt: awardTitle(award), side: 'left' }"
      :menu="[{ key: 'view-contest', label: t('list.p10.goToContest'), icon: Trophy, onSelect: () => goToContest(award.contestId) }]"
    >
      <template #media>
        <div class="h-13.5 w-18 shrink-0 overflow-hidden rounded border bg-muted/20 lg:h-18 lg:w-24">
          <CertificateFilledPreview
            v-if="previews[award.id]"
            :image-path="previews[award.id]!.imagePath"
            :elements="previews[award.id]!.elements"
            :placeholders="previews[award.id]!.placeholders"
            :max-height="72"
            class="size-full pointer-events-none"
          />
          <div v-else class="flex size-full items-center justify-center"><Award class="size-6 text-primary/70" /></div>
        </div>
      </template>
      <template #actions>
        <IconButton v-if="previews[award.id]" :label="t('certificates.previewFull')" @click="viewerAward = award">
          <Maximize2 class="size-4" />
        </IconButton>
        <IconButton v-if="award.canDownload" :label="t('contests.download')" :loading="downloadingId === award.id" @click="download(award)">
          <Download class="size-4" />
        </IconButton>
        <!-- Below lg there is no row menu and, without a preview, no viewer either. -->
        <IconButton v-if="!previews[award.id]" class="lg:hidden" :label="t('list.p10.goToContest')" @click="goToContest(award.contestId)">
          <Trophy class="size-4" />
        </IconButton>
      </template>
    </ListRow>
  </div>

  <CertificateViewer
    :open="!!viewerAward"
    :certificate="viewerCertificate"
    :preview="viewerAward ? previews[viewerAward.id] ?? null : null"
    :contest-id="viewerAward?.contestId"
    :is-loading="isLoadingPreviews"
    :is-downloading="downloadingId === viewerAward?.id"
    @update:open="(open) => !open && (viewerAward = null)"
    @download="viewerAward && download(viewerAward)"
    @view-contest="viewerAward && goToContest(viewerAward.contestId)"
  />
</template>
