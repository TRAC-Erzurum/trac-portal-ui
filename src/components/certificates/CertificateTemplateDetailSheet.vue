<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import CertificateFilledPreview from '@/components/certificates/CertificateFilledPreview.vue'
import type { CertificateTemplate } from '@/components/certificates/EditCertificateTemplateSheet.vue'
import { normalizeCertificateTemplateElement } from '@/components/certificates/certificate-template-defaults'
import { DetailSheet, EmptyState, ImageViewer, SectionHeader } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { getUploadedFileUrl, useFormat } from '@/composables'
import { api } from '@/lib/api'

/** What a certificate template looks like and where it is used, with delete and edit in the footer. */
const props = defineProps<{
  /** `null` closes the sheet. */
  template: CertificateTemplate | null
  branchId: string
  branchName: string
  branchCallSign: string
}>()

const emit = defineEmits<{
  close: []
  edit: []
  delete: []
}>()

const { t } = useI18n()
const format = useFormat()

interface Usage {
  id: string
  name: string
}

// Kept after `template` becomes null, so the content does not blank while the sheet closes.
const shown = ref<CertificateTemplate | null>(null)
const nets = ref<Usage[]>([])
const contests = ref<Usage[]>([])
const isLoading = ref(false)
const hasFailed = ref(false)
const viewerOpen = ref(false)
let request = 0

const fetchUsage = async () => {
  if (!shown.value) return
  const current = ++request
  isLoading.value = true
  hasFailed.value = false
  const base = `/branches/${props.branchId}/certificate-templates/${shown.value.id}`
  try {
    const [netList, contestList] = await Promise.all([
      api.get<Usage[]>(`${base}/nets-using`),
      api.get<Usage[]>(`${base}/contests-using`),
    ])
    if (current !== request) return
    nets.value = netList
    contests.value = contestList
  } catch {
    if (current === request) hasFailed.value = true
  } finally {
    if (current === request) isLoading.value = false
  }
}

watch(
  () => props.template,
  (template) => {
    if (!template) return
    shown.value = template
    nets.value = []
    contests.value = []
    fetchUsage()
  },
  { immediate: true },
)

const elements = computed(() => (shown.value?.elements ?? []).map(normalizeCertificateTemplateElement))

const sampleValues = computed<Record<string, string>>(() => {
  const today = format.date(new Date())
  return {
    operator_callsign: 'TA0XXX',
    operator_name: t('certificates.templateDetail.sampleOperatorName'),
    operator_country: 'Türkiye',
    operator_city: 'Erzurum',
    operator_district: 'Yakutiye',
    net_name: t('certificates.templateDetail.sampleNetName'),
    net_date: today,
    net_operator_callsign: 'TA0YYY',
    net_operator_name: t('certificates.templateDetail.sampleOperatorName'),
    branch_name: props.branchName,
    branch_callsign: props.branchCallSign,
    certificate_serial: 'TRAC-000001',
    participant_number: '1',
    issue_date: today,
    contest_name: t('certificates.templateDetail.sampleContestName'),
    contest_period: String(new Date().getFullYear()),
    award_rank: '1',
    award_score: '100',
    award_type: t('certificates.templateDetail.sampleAwardType'),
  }
})

const usageGroups = computed(() =>
  [
    { key: 'nets', title: t('certificates.templateDetail.nets'), items: nets.value },
    { key: 'contests', title: t('certificates.templateDetail.contests'), items: contests.value },
  ].filter((group) => group.items.length > 0),
)

const viewerImages = computed(() =>
  shown.value?.imagePath
    ? [{ src: getUploadedFileUrl(shown.value.imagePath), alt: shown.value.name }]
    : [],
)
</script>

<template>
  <DetailSheet
    :open="!!props.template"
    :title="shown?.name ?? ''"
    body-class="space-y-6"
    @update:open="(open) => { if (!open) emit('close') }"
  >
    <template v-if="shown">
      <button
        v-if="shown.imagePath"
        type="button"
        class="block w-full cursor-zoom-in rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        :aria-label="t('certificates.previewFull')"
        @click="viewerOpen = true"
      >
        <CertificateFilledPreview
          :key="shown.id"
          :image-path="shown.imagePath"
          :elements="elements"
          :placeholders="sampleValues"
        />
      </button>
      <ImageViewer v-model:open="viewerOpen" :images="viewerImages" :title="shown.name">
        <CertificateFilledPreview
          :image-path="shown.imagePath"
          :elements="elements"
          :placeholders="sampleValues"
          class="w-full"
        />
      </ImageViewer>

      <section>
        <SectionHeader size="sm" :title="t('certificates.templateDetail.usedIn')" />
        <div v-if="isLoading" class="space-y-2" aria-busy="true">
          <Skeleton class="h-5 w-2/3" />
          <Skeleton class="h-5 w-1/2" />
        </div>
        <EmptyState v-else-if="hasFailed" compact variant="error" @retry="fetchUsage" />
        <EmptyState
          v-else-if="usageGroups.length === 0"
          compact
          :message="t('certificates.templateDetail.notUsed')"
        />
        <div v-else class="space-y-4">
          <div v-for="group in usageGroups" :key="group.key">
            <h4 class="mb-1 text-xs text-muted-foreground">{{ group.title }}</h4>
            <ul class="space-y-1 text-sm">
              <li v-for="item in group.items" :key="item.id" class="break-words">{{ item.name }}</li>
            </ul>
          </div>
        </div>
      </section>
    </template>

    <template #footer>
      <Button variant="destructive" @click="emit('delete')">
        {{ t('common.delete') }}
      </Button>
      <Button variant="outline" @click="emit('edit')">
        {{ t('common.edit') }}
      </Button>
    </template>
  </DetailSheet>
</template>
