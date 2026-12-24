<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ChevronRight, Download } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import SectionHeader from '@/components/shared/SectionHeader.vue'
import CardRow from './CardRow.vue'
import { useCertificateAssets, type CertificateAssetItem } from '@/composables/useCertificateAssets'
import { useFormat } from '@/composables/useFormat'
import type { ActivityItem } from '@/types/profile-stats'

const props = defineProps<{
  activity: ActivityItem[]
  isOwn: boolean
  canOpenNets: boolean
}>()

const { t } = useI18n()
const { date } = useFormat()
const { downloadingAttendeeId, downloadCertificate } = useCertificateAssets()

const download = (item: CertificateAssetItem) =>
  downloadCertificate(item, { successMessage: t('certificates.downloadSuccess') })

interface Row {
  value: string
  sub: string
  to?: RouteLocationRaw
  certificate?: CertificateAssetItem
}

const rows = computed<Row[]>(() =>
  props.activity.map((item): Row => {
    switch (item.type) {
      case 'net':
        return {
          value: t(props.isOwn ? 'stats.activity.net' : 'stats.activity.netOther', { name: item.netName }),
          sub: item.position
            ? t('stats.activity.position', { date: date(item.date), n: item.position })
            : date(item.date),
          to: props.canOpenNets ? `/nets/${item.netId}` : undefined,
        }
      case 'netCertificate':
        return {
          value: t('stats.activity.certificate'),
          sub: `${item.netName} · ${date(item.netDate)}`,
          certificate: item,
        }
      case 'award':
        return {
          value: t(props.isOwn ? 'stats.activity.award' : 'stats.activity.awardOther', { name: item.contestName }),
          sub: date(item.issuedAt),
          to: `/contests/${item.contestId}`,
        }
      case 'qso':
        return {
          value: t('stats.activity.qso', { callSign: item.callSign }),
          sub: [date(item.confirmedAt), item.band, item.mode].filter(Boolean).join(' · '),
          to: { path: '/logbook', query: { search: item.callSign } },
        }
    }
  }),
)
</script>

<template>
  <Card v-if="rows.length" as="section">
    <SectionHeader :title="t('stats.activity.title')" class="mb-0" />
    <ul>
      <CardRow v-for="(row, index) in rows" :key="index" :value="row.value" :sub="row.sub">
        <template v-if="row.to || row.certificate" #default>
          <Button
            v-if="row.certificate"
            variant="outline"
            size="sm"
            :loading="downloadingAttendeeId === row.certificate.attendeeId"
            @click="download(row.certificate)"
          >
            <Download class="size-4" aria-hidden="true" />
            {{ t('stats.activity.download') }}
          </Button>
          <Button v-else as-child variant="outline" size="sm">
            <RouterLink :to="row.to!">
              {{ t('stats.activity.open') }}
              <ChevronRight class="size-4" aria-hidden="true" />
            </RouterLink>
          </Button>
        </template>
      </CardRow>
    </ul>
  </Card>
</template>
