<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ReportMap from '@/components/nets/report/ReportMap.vue'
import type { NetReportModel } from '@/lib/netReport/model'

defineProps<{ model: NetReportModel; locale: string }>()
const { t, n } = useI18n()
const mapRef = ref<InstanceType<typeof ReportMap> | null>(null)
const hasMap = computed(() => mapRef.value?.available ?? false)
const logoUrl = new URL('/logo-s.svg', window.location.origin).href

defineExpose({
  get loadedPromise() { return mapRef.value?.loadedPromise },
  get available() { return mapRef.value?.available ?? false },
})
</script>

<template>
  <main class="net-report-pdf">
    <header class="pdf-header">
      <div class="pdf-heading">
        <img class="pdf-logo" :src="logoUrl" alt="" />
        <div class="pdf-heading-copy">
          <div class="pdf-branch">{{ model.header.branchLine }}</div>
          <h1 class="pdf-net-name">{{ model.header.netName }}</h1>
          <div v-if="model.header.dateLine" class="pdf-date">{{ model.header.dateLine }}</div>
        </div>
      </div>
      <div class="pdf-meta">
        <div v-for="channel in model.header.channelLabels" :key="channel" class="pdf-meta-line pdf-mono">{{ channel }}</div>
        <div v-if="model.header.timeRange" class="pdf-meta-line pdf-mono">{{ model.header.timeRange }}</div>
        <div v-if="model.header.operatorCallSign" class="pdf-meta-line">
          {{ t('netReport.ledBy', { callSign: '' }).replace(/\s+$/, '') }} <span class="pdf-mono">{{ model.header.operatorCallSign }}</span>
        </div>
      </div>
    </header>
    <div class="pdf-rule" />

    <section class="pdf-summary" :class="{ 'pdf-summary-no-map': !hasMap }">
      <div v-show="hasMap" class="pdf-map-wrap">
        <ReportMap ref="mapRef" :counts="model.provinceCounts" :width="500" labels />
      </div>
      <div class="pdf-stats">
        <div class="pdf-stat"><strong>{{ n(model.attendees.length) }}</strong><span>{{ t('netReport.statAttendees', model.attendees.length) }}</span></div>
        <div class="pdf-stat"><strong>{{ n(model.provinceCount) }}</strong><span>{{ t('netReport.statProvinces', model.provinceCount) }}</span></div>
        <div class="pdf-stat"><strong>{{ n(model.districtCount) }}</strong><span>{{ t('netReport.statDistricts', model.districtCount) }}</span></div>
      </div>
    </section>

    <section class="pdf-summary-details">
      <div v-if="!model.topProvinceDistricts.hidden" class="pdf-detail-block">
        <h2>{{ t('netReport.districtsOf', { province: model.topProvinceDistricts.province }).toLocaleUpperCase(locale) }}</h2>
        <div class="pdf-segment-bar" role="img" :aria-label="t('netReport.districtsOf', { province: model.topProvinceDistricts.province })">
          <span v-for="segment in model.topProvinceDistricts.segments" :key="segment.name" :style="{ flexGrow: segment.count, backgroundColor: segment.color }" />
        </div>
        <div class="pdf-segment-legend">
          <span v-for="segment in model.topProvinceDistricts.segments" :key="segment.name"><i :style="{ backgroundColor: segment.color }" />{{ segment.name }} {{ segment.count }}</span>
        </div>
      </div>
      <div v-if="!model.joinFlow.hidden" class="pdf-detail-block">
        <h2>{{ t('netReport.joinFlow').toLocaleUpperCase(locale) }}</h2>
        <div class="pdf-flow" aria-hidden="true">
          <template v-if="model.joinFlow.useBars">
            <i v-for="bin in model.joinFlow.bins" :key="bin.index" class="pdf-flow-bar" :style="{ height: `${Math.max(2, bin.ratio * 46)}px` }" />
          </template>
          <template v-else>
            <template v-for="bin in model.joinFlow.bins" :key="bin.index">
              <i v-for="dot in bin.count" :key="dot" class="pdf-flow-dot" :style="{ left: `calc(3px + (100% - 6px) * ${bin.index / Math.max(model.joinFlow.bins.length - 1, 1)})`, bottom: `${3 + (dot - 1) * 9}px` }" />
            </template>
          </template>
        </div>
        <div class="pdf-flow-axis"><span v-for="label in model.joinFlow.axisLabels" :key="label">{{ label }}</span></div>
      </div>
    </section>

    <h2 class="pdf-table-title">{{ t('netReport.sectionAttendees') }}</h2>
    <p v-if="model.attendees.length === 0" class="pdf-empty">{{ t('netReport.noAttendees') }}</p>
    <table v-else class="pdf-attendees-table">
      <colgroup><col class="pdf-col-index" /><col class="pdf-col-call" /><col class="pdf-col-name" /><col class="pdf-col-qth" /><col class="pdf-col-signal" /><col class="pdf-col-time" /></colgroup>
      <thead><tr><th /><th>{{ t('netReport.colCallSign').toLocaleUpperCase(locale) }}</th><th>{{ t('netReport.colName').toLocaleUpperCase(locale) }}</th><th>{{ t('netReport.colQth').toLocaleUpperCase(locale) }}</th><th>{{ t('netReport.colSignal').toLocaleUpperCase(locale) }}</th><th>{{ t('netReport.colTime').toLocaleUpperCase(locale) }}</th></tr></thead>
      <tbody>
        <tr v-for="(attendee, index) in model.attendees" :key="attendee.id">
          <td class="pdf-row-number">{{ String(index + 1).padStart(2, '0') }}</td>
          <td class="pdf-call-sign">{{ attendee.callSign }}</td>
          <td>{{ attendee.name }}</td>
          <td><template v-if="attendee.district">{{ attendee.district }}<small class="pdf-qth-province"> · {{ attendee.province }}</small></template><template v-else>{{ attendee.province || attendee.qth || '-' }}</template></td>
          <td>{{ attendee.readabilitySignal }}</td>
          <td class="pdf-join-time">{{ attendee.joinTime }}</td>
        </tr>
      </tbody>
    </table>
    <p v-if="model.attendees.length" class="pdf-table-total">{{ t('netReport.total', { count: model.attendees.length, provinces: model.provinceCount }, model.attendees.length) }}</p>
  </main>
</template>

<style>
.net-report-pdf { box-sizing: border-box; width: 100%; color: #1d201c; font-family: 'IBM Plex Sans', sans-serif; }
.pdf-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; margin-bottom: 16px; }
.pdf-heading { display: flex; align-items: flex-start; gap: 14px; min-width: 0; }
.pdf-logo { width: 74px; height: 74px; object-fit: contain; flex: none; }
.pdf-heading-copy { min-width: 0; }
.pdf-branch { color: #34472e; font: 700 16px/1.2 'Barlow Semi Condensed', sans-serif; margin: 0 0 4px; }
.pdf-net-name { margin: 0 0 5px; font: 700 22px/1.12 'Barlow Semi Condensed', sans-serif; overflow-wrap: anywhere; }
.pdf-date { color: #6b6a60; font-size: 11px; }
.pdf-meta { flex: none; min-width: 170px; text-align: right; font-size: 11px; line-height: 1.55; }
.pdf-meta-line { white-space: nowrap; }
.pdf-mono { font-family: 'IBM Plex Mono', monospace; font-weight: 500; }
.pdf-rule { height: 3px; background: #34472e; margin-bottom: 14px; }
.pdf-summary { display: grid; grid-template-columns: minmax(0, 1fr) 170px; align-items: center; gap: 20px; margin-bottom: 12px; }
.pdf-summary-no-map { grid-template-columns: 1fr; }
.pdf-map-wrap { min-width: 0; }
.pdf-map-wrap .report-map { display: block; max-width: 100%; height: auto; }
.pdf-stats { display: flex; flex-direction: column; gap: 5px; }
.pdf-stat { display: flex; align-items: baseline; gap: 8px; }
.pdf-stat strong { font: 700 28px/1 'Barlow Semi Condensed', sans-serif; }
.pdf-stat span { color: #6b6a60; font-size: 12px; }
.pdf-summary-details { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin: 0 0 15px; }
.pdf-detail-block h2 { margin: 0 0 7px; font: 700 13px/1.2 'Barlow Semi Condensed', sans-serif; }
.pdf-segment-bar { display: flex; height: 12px; overflow: hidden; }
.pdf-segment-legend { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 6px; font-size: 9px; }
.pdf-segment-legend span { display: inline-flex; align-items: center; gap: 4px; }
.pdf-segment-legend i { width: 7px; height: 7px; flex: none; }
.pdf-flow { position: relative; display: flex; align-items: flex-end; justify-content: space-between; height: 55px; border-bottom: 1px solid #d8ceb2; }
.pdf-flow-dot { position: absolute; width: 6px; height: 6px; border-radius: 50%; background: #34472e; transform: translateX(-50%); }
.pdf-flow-bar { flex: 1; max-width: 9px; background: #34472e; margin: 0 1px; }
.pdf-flow-axis { display: flex; justify-content: space-between; gap: 3px; margin-top: 4px; color: #6b6a60; font: 9px 'IBM Plex Mono', monospace; }
.pdf-table-title { margin: 0 0 6px; font: 700 17px/1.2 'Barlow Semi Condensed', sans-serif; }
.pdf-empty { margin: 20px 0; color: #6b6a60; }
.pdf-attendees-table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 10.5px; }
.pdf-col-index { width: 6%; }.pdf-col-call { width: 19%; }.pdf-col-name { width: 23%; }.pdf-col-qth { width: 25%; }.pdf-col-signal { width: 12%; }.pdf-col-time { width: 15%; }
.pdf-attendees-table thead { display: table-header-group; }
.pdf-attendees-table th { padding: 5px 6px; border-bottom: 1.5px solid #1d201c; text-align: left; font: 700 10px/1.2 'Barlow Semi Condensed', sans-serif; }
.pdf-attendees-table th:last-child { text-align: right; }
.pdf-attendees-table td { padding: 7px 6px; border-bottom: 1px solid #e2d9bd; vertical-align: middle; overflow-wrap: anywhere; }
.pdf-attendees-table tbody tr { break-inside: avoid; page-break-inside: avoid; }
.pdf-row-number,.pdf-join-time { color: #6b6a60; font-family: 'IBM Plex Mono', monospace; font-size: 9.5px; }
.pdf-call-sign { font-family: 'IBM Plex Mono', monospace; font-size: 10px; font-weight: 600; }
.pdf-qth-province { color: #6b6a60; font-size: 9px; }
.pdf-join-time { text-align: right; white-space: nowrap; }
.pdf-table-total { margin: 8px 6px 0; text-align: right; font-size: 10px; }
</style>
