<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { MapPin, ThumbsDown, ThumbsUp } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { DetailSheet, ImageViewer, StatusDot, type ImageViewerImage } from '@/components/shared'
import { getUploadedFileUrl, useFormat } from '@/composables'
import { getAllowedChildTypes } from '@/lib/observation-hierarchy'
import { getObservationTypeIcon } from '@/lib/observation-icons'
import {
  OBSERVATION_CONFIDENCE_TONE,
  OBSERVATION_SEVERITY_TONE,
  OBSERVATION_STATUS_TONE,
} from '@/lib/status-tones'
import { TONE_DOT_CLASS } from '@/lib/tone'
import type { ObservationFeedbackType, ObservationPhoto, RankedObservation } from '@/types/disaster'

const props = defineProps<{
  open: boolean
  observation: RankedObservation | null
  children: RankedObservation[]
  readOnly: boolean
  userFeedbackMap: Record<string, ObservationFeedbackType | null>
  currentUserId?: string
}>()
const emit = defineEmits<{
  'update:open': [value: boolean]
  support: [id: string]
  contradict: [id: string]
  addInformation: []
  showOnMap: []
}>()

const { t } = useI18n()
const { dateTime, time } = useFormat()

const typeLabel = (o: RankedObservation) => {
  const label = t(`disaster.observationType.${o.type}`)
  return o.resourceKind ? `${label} · ${t(`disaster.resourceKind.${o.resourceKind}`)}` : label
}

const reporterFor = (o: RankedObservation) => o.reporterCallSign || o.reporterEmail || o.createdBy || ''

const isOwn = (o: RankedObservation) =>
  props.currentUserId != null && o.createdByUserId === props.currentUserId

const headerLine = computed(() => {
  const o = props.observation
  if (!o) return undefined
  const location = o.locationLabel
    || (o.lat != null && o.lng != null ? `${o.lat.toFixed(4)}, ${o.lng.toFixed(4)}` : '')
  return [location, dateTime(o.eventTime), reporterFor(o)].filter(Boolean).join(' · ')
})

function statusKey(o: RankedObservation) {
  if (o.status == null) return null
  return o.closureRefuted ? 'CLOSURE_REFUTED' : o.status
}

function needStageKey(o: RankedObservation) {
  if (o.type !== 'RESOURCE_NEED') return null
  switch (o.latestFollowUp?.type) {
    case 'RESOURCE_DISPATCHED':
      return 'DISPATCHED'
    case 'RESOURCE_DELIVERED':
      return 'DELIVERED'
    case 'RESOURCE_FULFILLED':
      return 'FULFILLED'
    default:
      return 'OPEN'
  }
}

// The record itself first, then its follow-ups in time order.
const timeline = computed(() => {
  const root = props.observation
  if (!root) return []
  const byId = new Map([root, ...props.children].map(o => [o.id, o]))
  const sorted = [...props.children].sort(
    (a, b) => new Date(a.eventTime).getTime() - new Date(b.eventTime).getTime(),
  )
  return [root, ...sorted].map((o) => {
    const target = o.followsObservationId ? byId.get(o.followsObservationId) : undefined
    return {
      o,
      isRoot: o.id === root.id,
      followsLabel: target
        ? `${t(`disaster.observationType.${target.type}`)} ${time(target.eventTime)}`
        : null,
      statusKey: statusKey(o),
      stageKey: needStageKey(o),
    }
  })
})

const canAddInformation = computed(
  () => !props.readOnly && !!props.observation && getAllowedChildTypes(props.observation.type).length > 0,
)

const rootPhotos = computed(() => props.observation?.photos ?? [])
const mosaicPhotos = computed(() => rootPhotos.value.slice(0, 3))

const viewer = ref<{ images: ImageViewerImage[]; index: number } | null>(null)

function openPhoto(photos: ObservationPhoto[], index: number) {
  viewer.value = {
    images: photos.map((photo, i) => ({
      src: getUploadedFileUrl(photo.filePath),
      alt: `${t('disaster.photos')} ${i + 1}`,
    })),
    index,
  }
}

const voteClass = 'aria-pressed:border-primary aria-pressed:text-primary'
</script>

<template>
  <DetailSheet
    :open="props.open"
    :title="props.observation ? typeLabel(props.observation) : t('disaster.observations')"
    :description="headerLine"
    size="lg"
    body-class="space-y-4"
    @update:open="emit('update:open', $event)"
  >
    <template v-if="props.observation">
      <div class="flex flex-wrap gap-x-4 gap-y-1">
        <StatusDot v-if="props.observation.severity" :tone="OBSERVATION_SEVERITY_TONE[props.observation.severity]">
          {{ t(`disaster.severityLevel.${props.observation.severity}`) }}
        </StatusDot>
        <StatusDot v-if="props.observation.groupStatus" :tone="OBSERVATION_STATUS_TONE[props.observation.groupStatus]">
          {{ t(`disaster.recordStatus.${props.observation.groupStatus}`) }}
        </StatusDot>
        <StatusDot :tone="OBSERVATION_CONFIDENCE_TONE[props.observation.confidenceLabel]">
          {{ t(`disaster.confidence.${props.observation.confidenceLabel}`) }}
        </StatusDot>
      </div>

      <p v-if="props.observation.description" class="text-sm whitespace-pre-wrap">{{ props.observation.description }}</p>

      <div
        v-if="mosaicPhotos.length"
        class="grid gap-1"
        :class="[
          mosaicPhotos.length === 1 ? 'grid-cols-1' : mosaicPhotos.length === 2 ? 'grid-cols-2' : 'aspect-[4/3] grid-cols-[2fr_1fr] grid-rows-2',
        ]"
      >
        <button
          v-for="(photo, index) in mosaicPhotos"
          :key="photo.id"
          type="button"
          class="relative min-h-0 overflow-hidden rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          :class="[
            mosaicPhotos.length === 1 && 'aspect-[4/3]',
            mosaicPhotos.length === 2 && 'aspect-square',
            mosaicPhotos.length === 3 && index === 0 && 'row-span-2',
          ]"
          :aria-label="`${t('disaster.photos')} ${index + 1}`"
          @click="openPhoto(rootPhotos, index)"
        >
          <img :src="getUploadedFileUrl(photo.filePath)" alt="" loading="lazy" class="size-full object-cover">
          <span
            v-if="index === 2 && rootPhotos.length > 3"
            class="absolute inset-0 flex items-center justify-center bg-background/70 text-lg font-semibold"
          >+{{ rootPhotos.length - 3 }}</span>
        </button>
      </div>

      <div>
        <p class="mb-3 text-sm font-medium text-muted-foreground">{{ t('disaster.timeline') }}</p>
        <ol class="relative ms-2 space-y-4 border-s">
          <li v-for="entry in timeline" :key="entry.o.id" class="ms-4">
            <span
              class="absolute -start-1.5 mt-1.5 size-3 rounded-full border border-background"
              :class="TONE_DOT_CLASS[entry.o.severity ? OBSERVATION_SEVERITY_TONE[entry.o.severity] : 'neutral']"
              :title="entry.o.severity ? t(`disaster.severityLevel.${entry.o.severity}`) : undefined"
            />
            <p class="inline-flex items-center gap-1.5 text-sm font-medium">
              <component :is="getObservationTypeIcon(entry.o.type)" class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              {{ typeLabel(entry.o) }}
            </p>
            <p class="mt-0.5 text-xs text-muted-foreground">
              {{ dateTime(entry.o.eventTime) }} ·
              <span v-if="isOwn(entry.o)" class="font-medium text-primary">{{ t('disaster.yourObservation') }}</span>
              <span v-else>{{ reporterFor(entry.o) }}</span>
            </p>
            <p v-if="entry.followsLabel" class="mt-0.5 text-xs text-muted-foreground">→ {{ entry.followsLabel }}</p>
            <p v-if="!entry.isRoot && entry.o.description" class="mt-1 text-sm">{{ entry.o.description }}</p>
            <div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted-foreground">
              <StatusDot :tone="OBSERVATION_CONFIDENCE_TONE[entry.o.confidenceLabel]">
                {{ t(`disaster.confidence.${entry.o.confidenceLabel}`) }}
              </StatusDot>
              <span v-if="entry.statusKey">{{ t(`disaster.recordStatus.${entry.statusKey}`) }}</span>
              <span v-if="entry.stageKey">{{ t(`disaster.needStage.${entry.stageKey}`) }}</span>
              <template v-if="props.readOnly">
                <span class="inline-flex items-center gap-1" :title="t('disaster.observedToo')">
                  <ThumbsUp class="size-3.5" aria-hidden="true" />{{ entry.o.supportCount }}
                </span>
                <span class="inline-flex items-center gap-1" :title="t('disaster.observationDifferent')">
                  <ThumbsDown class="size-3.5" aria-hidden="true" />{{ entry.o.contradictCount }}
                </span>
              </template>
            </div>
            <!-- The record's own vote buttons are in the action row below the timeline. -->
            <template v-if="!props.readOnly && !entry.isRoot">
              <div class="mt-1 flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  :class="voteClass"
                  :disabled="isOwn(entry.o)"
                  :aria-pressed="props.userFeedbackMap[entry.o.id] === 'SUPPORT'"
                  :aria-label="`${t('disaster.observedToo')} (${entry.o.supportCount})`"
                  @click="emit('support', entry.o.id)"
                >
                  <ThumbsUp class="size-4" aria-hidden="true" />{{ entry.o.supportCount }}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  :class="voteClass"
                  :disabled="isOwn(entry.o)"
                  :aria-pressed="props.userFeedbackMap[entry.o.id] === 'CONTRADICT'"
                  :aria-label="`${t('disaster.observationDifferent')} (${entry.o.contradictCount})`"
                  @click="emit('contradict', entry.o.id)"
                >
                  <ThumbsDown class="size-4" aria-hidden="true" />{{ entry.o.contradictCount }}
                </Button>
              </div>
              <p v-if="isOwn(entry.o)" class="mt-1 text-xs text-muted-foreground">{{ t('disaster.cannotVoteOwn') }}</p>
            </template>
            <div v-if="!entry.isRoot && entry.o.photos?.length" class="mt-2 flex flex-wrap gap-2">
              <button
                v-for="(photo, index) in entry.o.photos"
                :key="photo.id"
                type="button"
                class="size-16 shrink-0 overflow-hidden rounded-md border focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                :aria-label="`${t('disaster.photos')} ${index + 1}`"
                @click="openPhoto(entry.o.photos ?? [], index)"
              >
                <img :src="getUploadedFileUrl(photo.filePath)" alt="" loading="lazy" class="size-full object-cover">
              </button>
            </div>
          </li>
        </ol>
      </div>

      <div class="flex flex-wrap gap-2 border-t pt-3">
        <template v-if="!props.readOnly">
          <Button
            type="button"
            variant="outline"
            :class="voteClass"
            :disabled="isOwn(props.observation)"
            :aria-pressed="props.userFeedbackMap[props.observation.id] === 'SUPPORT'"
            @click="emit('support', props.observation.id)"
          >
            <ThumbsUp class="size-4" aria-hidden="true" />
            {{ t('disaster.observedToo') }} · {{ props.observation.supportCount }}
          </Button>
          <Button
            type="button"
            variant="outline"
            :class="voteClass"
            :disabled="isOwn(props.observation)"
            :aria-pressed="props.userFeedbackMap[props.observation.id] === 'CONTRADICT'"
            @click="emit('contradict', props.observation.id)"
          >
            <ThumbsDown class="size-4" aria-hidden="true" />
            {{ t('disaster.observationDifferent') }} · {{ props.observation.contradictCount }}
          </Button>
        </template>
        <Button type="button" variant="outline" @click="emit('showOnMap')">
          <MapPin class="size-4" aria-hidden="true" />
          {{ t('disaster.showOnMap') }}
        </Button>
        <p v-if="!props.readOnly && isOwn(props.observation)" class="w-full text-xs text-muted-foreground">
          {{ t('disaster.cannotVoteOwn') }}
        </p>
      </div>
    </template>

    <template v-if="canAddInformation" #footer>
      <Button type="button" variant="outline" @click="emit('addInformation')">{{ t('disaster.addInformation') }}</Button>
    </template>
  </DetailSheet>

  <ImageViewer
    :open="viewer !== null"
    :images="viewer?.images ?? []"
    :index="viewer?.index ?? 0"
    @update:open="(value) => !value && (viewer = null)"
  />
</template>
