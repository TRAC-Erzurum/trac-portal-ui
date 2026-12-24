<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ClipboardList, Download } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import type { RouteLocationRaw } from 'vue-router'
import { EmptyState, IconButton, ListGroupHeader, ListRow, ListRowSkeleton, RowLinkButton } from '@/components/shared'
import { useFormat } from '@/composables'
import { useCertificateAssets, type CertificateAssetItem } from '@/composables/useCertificateAssets'
import { api } from '@/lib/api'
import { istanbulDay } from '@/lib/istanbul-day'
import { planDisplayName } from '@/lib/scheduler-name'
import { translateError } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import type { DashboardTask, TaskGroup } from '@/types/dashboard'
import DashboardWidget from './widgets/DashboardWidget.vue'
import { useBlockData } from './useBlockData'

const GROUPS: TaskGroup[] = ['setup', 'leadership', 'branch', 'own']

const { t, locale } = useI18n()
const { date } = useFormat()
const authStore = useAuthStore()
const { downloadingAttendeeId, downloadCertificate } = useCertificateAssets()

const { data, loading, failed, load } = useBlockData(
  async () => (await api.get<{ items: DashboardTask[] }>('/dashboard/tasks')).items ?? [],
)
void load()

function daysSince(since: string) {
  return Math.round((Date.parse(istanbulDay()) - Date.parse(istanbulDay(new Date(since)))) / 86_400_000)
}

function requestAge(since?: string) {
  if (!since) return undefined
  const n = daysSince(since)
  if (n <= 0) return t('home.todo.today')
  if (n === 1) return t('home.todo.yesterday')
  return t('home.todo.waitingDays', { n })
}

function unmetFor(since?: string) {
  if (!since) return undefined
  const hours = Math.floor((Date.now() - Date.parse(since)) / 3_600_000)
  if (hours < 1) return undefined
  if (hours >= 48) return t('home.todo.unmetDays', { n: Math.floor(hours / 24) })
  return t('home.todo.unmetHours', { n: hours })
}

function joined(...parts: (string | undefined)[]) {
  return parts.filter(Boolean).join(' · ') || undefined
}

interface Row {
  key: string
  group: TaskGroup
  title: string
  subtitle?: string
  actionLabel: string
  to?: RouteLocationRaw
  attendeeId?: string
}

function describe(item: DashboardTask): Omit<Row, 'key' | 'group'> {
  const n = item.count ?? 0
  const admin = '/admin/requests'
  switch (item.type) {
    case 'resourceNeed':
      return {
        title: t('home.todo.resourceNeed', { n }),
        subtitle: unmetFor(item.since),
        actionLabel: t('home.todo.openNeed'),
        to: `/disasters/${item.targetId}`,
      }
    case 'membershipRequests':
      return {
        title: t('home.todo.membership', { n }),
        subtitle: requestAge(item.since),
        actionLabel: t('home.todo.reviewMembership'),
        to: admin,
      }
    case 'callSignRequests': {
      const key = {
        registration: 'home.todo.callSignRegistration',
        renewal: 'home.todo.callSignRenewal',
        historical: 'home.todo.callSignHistorical',
      }
      return {
        title: t('home.todo.callSign', { n }),
        subtitle: item.callSign && item.requestType ? t(key[item.requestType], { callSign: item.callSign }) : undefined,
        actionLabel: t('home.todo.review'),
        to: admin,
      }
    }
    case 'passwordResetRequests':
      return {
        title: t('home.todo.password', { n }),
        subtitle: requestAge(item.since),
        actionLabel: t('home.todo.review'),
        to: admin,
      }
    case 'feedbackFailed':
      return {
        title: t('home.todo.feedback', { n }),
        actionLabel: t('home.todo.openFeedback'),
        to: '/admin/feedback',
      }
    case 'planEnding':
      return {
        title: t('home.todo.planEnding'),
        subtitle: joined(
          item.name ? planDisplayName({ name: item.name, plan: item.plan }, item.date, locale.value) : undefined,
          item.date ? date(item.date) : undefined,
        ),
        actionLabel: t('home.todo.openPlan'),
        to: '/nets?tab=plan',
      }
    case 'certificateReady':
      return {
        title: t('home.todo.certificate'),
        subtitle: joined(item.date ? date(item.date) : undefined, item.name),
        actionLabel: t('home.todo.downloadCertificate'),
        attendeeId: item.targetId,
      }
    case 'qsoPending':
      return {
        title: t('home.todo.qso', { n }),
        subtitle: item.since ? t('home.todo.oldest', { date: date(item.since, { utc: true }) }) : undefined,
        actionLabel: t('home.todo.openLogbook'),
        to: '/logbook?status=UNCONFIRMED',
      }
    case 'missingCallSign':
      return {
        title: t('home.todo.callSignMissing'),
        subtitle: t('home.todo.callSignMissingSub'),
        actionLabel: t('home.todo.addCallSign'),
        to: '/account?edit=operator',
      }
    case 'missingLocation':
      return {
        title: t('home.todo.location'),
        subtitle: t(authStore.isGuest ? 'home.todo.locationMapSub' : 'home.todo.locationDistanceSub'),
        actionLabel: t('home.todo.addLocation'),
        to: '/account?edit=operator',
      }
    case 'missingEmergencyContact':
      return {
        title: t('home.todo.emergency'),
        subtitle: t('home.todo.emergencySub'),
        actionLabel: t('home.todo.addContact'),
        to: '/account?edit=emergency',
      }
  }
}

const rows = computed<Row[]>(() => {
  // Guests and users without an operator get one group, their own items included.
  const setupOnly = authStore.isGuest || !authStore.hasOperator
  return (data.value ?? []).map((item, index) => ({
    ...describe(item),
    key: `${item.type}-${item.targetId ?? index}`,
    group: setupOnly ? 'setup' : item.group === 'setup' ? 'own' : item.group,
  }))
})

const groups = computed(() =>
  GROUPS.map((group) => ({ group, rows: rows.value.filter((row) => row.group === group) })).filter(
    (entry) => entry.rows.length,
  ),
)

const title = computed(() =>
  rows.value.length ? `${t('home.todo.title')} · ${rows.value.length}` : t('home.todo.title'),
)

async function download(attendeeId?: string) {
  const operatorId = authStore.user?.operator?.id
  if (!attendeeId || !operatorId) return
  try {
    // The task carries the attendee id only; the certificate list has the rest.
    const items = await api.get<CertificateAssetItem[]>(`/operator/${operatorId}/certificates`)
    const item = items.find((entry) => entry.attendeeId === attendeeId)
    if (item) await downloadCertificate(item)
    else toast.error(t('error.notFound'))
  } catch (e) {
    toast.error(translateError((e as { message?: string }).message ?? 'error.serverError'))
  }
}
</script>

<template>
  <DashboardWidget v-if="loading || failed || rows.length" :icon="ClipboardList" :title="title">
    <div class="px-2">
      <ListRowSkeleton v-if="loading" :count="3" />
      <EmptyState v-else-if="failed" variant="error" compact @retry="load" />
      <template v-else>
        <template v-for="entry in groups" :key="entry.group">
          <ListGroupHeader v-if="groups.length > 1" :label="t(`home.todo.group.${entry.group}`)" />
          <ListRow v-for="row in entry.rows" :key="row.key" :title="row.title" :subtitle="row.subtitle">
            <template #actions>
              <RowLinkButton v-if="row.to" :to="row.to" :label="row.actionLabel" />
              <IconButton
                v-else
                variant="outline"
                :label="row.actionLabel"
                :disabled="!!downloadingAttendeeId"
                @click="download(row.attendeeId)"
              >
                <Download class="size-4" />
              </IconButton>
            </template>
          </ListRow>
        </template>
      </template>
    </div>
  </DashboardWidget>
</template>
