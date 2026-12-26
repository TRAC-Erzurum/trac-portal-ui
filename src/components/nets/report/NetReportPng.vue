<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormat } from '@/composables'
import ReportMap from '@/components/nets/report/ReportMap.vue'
import {
  computeNetReportModel,
  type NetReportAttendee,
  type NetReportAttendeeInput,
  type NetReportNetInput,
} from '@/lib/netReport/model'

const props = defineProps<{
  net: NetReportNetInput
  attendees: readonly NetReportAttendeeInput[]
}>()

const { locale, t } = useI18n()
const { longDate, time } = useFormat()

const templateRef = ref<HTMLElement | null>(null)
const mapRef = ref<InstanceType<typeof ReportMap> | null>(null)

const model = computed(() =>
  computeNetReportModel(
    props.net,
    props.attendees,
    {
      dateLine: (value) => longDate(value),
      time: (value) => time(value),
    },
    locale.value || 'tr',
    {
      other: t('netReport.other'),
      unspecified: t('netReport.cityNotSpecified'),
      otherDistricts: t('netReport.otherDistricts'),
      noDistrict: t('netReport.noDistrict'),
    },
  ),
)

const isTwoColumns = computed(() => model.value.attendees.length > 30)
const halfCount = computed(() => Math.ceil(model.value.attendees.length / 2))
const leftColumnAttendees = computed(() => model.value.attendees.slice(0, halfCount.value))
const rightColumnAttendees = computed(() => model.value.attendees.slice(halfCount.value))
const footerProvinceRows = computed(() => [
  ...model.value.provinceRows.filter((row) => row.kind === 'province'),
  ...model.value.provinceRows.filter((row) => row.kind === 'unspecified'),
  ...model.value.provinceRows.filter((row) => row.kind === 'other'),
])

function padIndex(index: number): string {
  return String(index + 1).padStart(2, '0')
}

function hasName(attendee: NetReportAttendee): boolean {
  return Boolean(attendee.name && attendee.name !== '-')
}

function twoColQth(attendee: NetReportAttendee): string {
  return attendee.district || attendee.qth
}

defineExpose({
  templateRef,
  get mapReady() {
    return mapRef.value?.loadedPromise
  },
})
</script>

<template>
  <div ref="templateRef" class="nrp-root fixed -left-2500 top-0">
    <header class="nrp-top">
      <div class="nrp-head-main">
        <div class="nrp-brand">
          <img src="/logo-s.svg" alt="" class="nrp-logo" />
          <span v-if="model.header.branchLine">{{ model.header.branchLine }}</span>
        </div>
        <h2 class="nrp-title">{{ model.header.netName }}</h2>
        <div v-if="model.header.dateLine || model.header.timeRange || model.header.channelLabels.length" class="nrp-sub">
          <div v-if="model.header.dateLine || model.header.timeRange">
            <template v-if="model.header.dateLine">{{ model.header.dateLine }}</template>
            <template v-if="model.header.dateLine && model.header.timeRange"> · </template>
            <span v-if="model.header.timeRange" class="nrp-mono">{{ model.header.timeRange }}</span>
          </div>
          <div v-for="(channel, index) in model.header.channelLabels" :key="index" class="nrp-mono">
            {{ channel }}
          </div>
        </div>
      </div>
      <div class="nrp-aside">
        <ReportMap ref="mapRef" :counts="model.provinceCounts" :width="360" :labels="false" class="nrp-map" />
        <div class="nrp-chips">
          <span class="nrp-chip" style="border: 2px solid #1d201c; border-radius: 5px; padding: 6px 13px; color: #1d201c; background-color: #fbf8f0; box-shadow: 0 3px 0 #1d201c;">
            <b>{{ model.attendees.length }}</b>{{ t('netReport.statAttendees', model.attendees.length) }}
          </span>
          <span class="nrp-chip" style="border: 2px solid #1d201c; border-radius: 5px; padding: 6px 13px; color: #1d201c; background-color: #fbf8f0; box-shadow: 0 3px 0 #1d201c;">
            <b>{{ model.provinceCount }}</b>{{ t('netReport.statProvinces', model.provinceCount) }}
          </span>
        </div>
      </div>
    </header>

    <div v-if="model.attendees.length === 0" class="nrp-empty">
      {{ t('netReport.noAttendees') }}
    </div>

    <div v-else-if="isTwoColumns" class="nrp-list nrp-list-c2">
      <div>
        <div v-for="(attendee, index) in leftColumnAttendees" :key="attendee.id" class="nrp-p2">
          <span class="nrp-num nrp-p2-num">{{ padIndex(index) }}</span>
          <div class="nrp-p2-main">
            <div class="nrp-p2-call">{{ attendee.callSign }}</div>
            <div class="nrp-p2-meta">
              <template v-if="hasName(attendee)">{{ attendee.name }} <small>· {{ twoColQth(attendee) }}</small></template>
              <small v-else>{{ twoColQth(attendee) }}</small>
            </div>
          </div>
          <span class="nrp-p2-time">{{ attendee.joinTime }}</span>
        </div>
      </div>
      <div>
        <div v-for="(attendee, index) in rightColumnAttendees" :key="attendee.id" class="nrp-p2">
          <span class="nrp-num nrp-p2-num">{{ padIndex(index + halfCount) }}</span>
          <div class="nrp-p2-main">
            <div class="nrp-p2-call">{{ attendee.callSign }}</div>
            <div class="nrp-p2-meta">
              <template v-if="hasName(attendee)">{{ attendee.name }} <small>· {{ twoColQth(attendee) }}</small></template>
              <small v-else>{{ twoColQth(attendee) }}</small>
            </div>
          </div>
          <span class="nrp-p2-time">{{ attendee.joinTime }}</span>
        </div>
      </div>
    </div>

    <div v-else class="nrp-list nrp-list-c1">
      <div v-for="(attendee, index) in model.attendees" :key="attendee.id" class="nrp-p1">
        <span class="nrp-num">{{ padIndex(index) }}</span>
        <span class="nrp-p1-call">{{ attendee.callSign }}</span>
        <span class="nrp-p1-name">{{ hasName(attendee) ? attendee.name : '' }}</span>
        <span class="nrp-p1-qth">{{ attendee.qth }}</span>
        <span class="nrp-p1-time">{{ attendee.joinTime }}</span>
      </div>
    </div>

    <footer class="nrp-ft">
      <span class="nrp-ft-provinces">
        <template v-for="(row, index) in footerProvinceRows" :key="`${row.kind}-${row.name}`">
          <template v-if="index > 0"> · </template>
          <span class="nrp-ft-item"><b>{{ row.name }}</b>&nbsp;{{ row.count }}</span>
        </template>
      </span>
      <span class="nrp-ft-thanks">{{ t('netReport.thanks') }}</span>
    </footer>
  </div>
</template>
