<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Award, Share2 } from 'lucide-vue-next'
import { EmptyState, SectionHeader } from '@/components/shared'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { toIntlLocale } from '@/lib/formatters'
import { formatNetDuration } from '@/lib/net-duration'
import type { NetSummary } from '@/types/stats-pages'

const props = defineProps<{
  summary: NetSummary | null
  failed: boolean
  /** `null` until the attendees have loaded. */
  attendeeCount: number | null
  durationMinutes: number | null
  distribution: { byCountry: unknown[]; byCity: unknown[] }
  showCertificate: boolean
  canShare: boolean
  isSharing: boolean
}>()

const emit = defineEmits<{ certificate: []; share: []; retry: [] }>()

const { t, locale } = useI18n()

const headline = computed(() => {
  const s = props.summary
  if (!s) return ''
  const sessions = s.previous
  const current = sessions.at(-1)
  if (current && sessions.length >= 2) {
    const earlier = sessions.slice(0, -1)
    if (s.isWeekly && earlier.every((session) => session.attendeeCount < current.attendeeCount)) {
      const weekMs = 7 * 24 * 3600 * 1000
      return t('stats.net.headlineBusiest', {
        count: s.attendeeCount,
        weeks: Math.round((new Date(current.date).getTime() - new Date(sessions[0]!.date).getTime()) / weekMs) + 1,
        weekday: new Intl.DateTimeFormat(toIntlLocale(locale.value), { weekday: 'long', timeZone: 'Europe/Istanbul' })
          .format(new Date(current.date)),
      })
    }
    if (s.average != null) {
      return t('stats.net.headlineAverage', { count: s.attendeeCount, n: sessions.length, average: s.average })
    }
  }
  return t('stats.net.headlineCount', { count: s.attendeeCount })
})

const absent = computed(() => props.summary?.me?.attended === false)

const fields = computed(() => {
  const out: { label: string; value: string | number }[] = []
  if (props.attendeeCount != null) out.push({ label: t('stats.net.tileAttendees'), value: props.attendeeCount })
  if (props.durationMinutes != null) out.push({ label: t('stats.net.duration'), value: formatNetDuration(props.durationMinutes, t) })
  if (props.distribution.byCity.length) out.push({ label: t('stats.net.tileCities'), value: props.distribution.byCity.length })
  if (props.distribution.byCountry.length) out.push({ label: t('stats.net.tileCountries'), value: props.distribution.byCountry.length })

  const s = props.summary
  if (!s) return out
  const me = s.me
  if (me?.attended) {
    if (me.position != null) out.push({ label: t('stats.net.position'), value: `${me.position}. / ${s.attendeeCount}` })
    if (me.readability != null && me.signalStrength != null) {
      out.push({ label: t('stats.net.report'), value: `${me.readability}${me.signalStrength}` })
    }
    if (me.seriesCount != null) out.push({ label: t('stats.net.series'), value: t('stats.net.seriesValue', { n: me.seriesCount }) })
  }
  if (s.average != null) {
    const delta = s.attendeeCount - s.average
    out.push({
      label: t('stats.net.vsAverage'),
      value: delta === 0 ? t('stats.net.same') : t('stats.net.delta', { delta: delta > 0 ? `+${delta}` : delta }),
    })
  }
  return out
})
</script>

<template>
  <Card as="section">
    <SectionHeader as="h2" :title="t('stats.net.title')" class="mb-0">
      <template v-if="props.showCertificate || props.canShare" #actions>
        <Button v-if="props.showCertificate" variant="outline" size="sm" @click="emit('certificate')">
          <Award class="size-4" />
          {{ t('stats.net.downloadMine') }}
        </Button>
        <Button v-if="props.canShare" variant="outline" size="sm" :loading="props.isSharing" @click="emit('share')">
          <Share2 class="size-4" />
          {{ t('stats.net.share') }}
        </Button>
      </template>
    </SectionHeader>

    <div class="min-w-0 space-y-4">
      <EmptyState v-if="props.failed" compact variant="error" @retry="emit('retry')" />
      <Skeleton v-else-if="!props.summary" class="h-12 w-full rounded-lg" />
      <template v-else>
        <p class="text-lg font-semibold">{{ headline }}</p>
        <p v-if="absent" class="text-sm text-muted-foreground">{{ t('stats.net.absent') }}</p>
      </template>
      <dl v-if="fields.length" class="flex flex-wrap gap-x-7 gap-y-2">
        <div v-for="field in fields" :key="field.label">
          <dt class="text-3xs tracking-wide text-muted-foreground uppercase">{{ field.label }}</dt>
          <dd class="text-xl font-bold tabular-nums">{{ field.value }}</dd>
        </div>
      </dl>
    </div>
  </Card>
</template>
