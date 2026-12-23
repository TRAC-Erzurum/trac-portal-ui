<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Send } from 'lucide-vue-next'
import FeedbackGithubStatusBadge from '@/components/feedback/FeedbackGithubStatusBadge.vue'
import { AlertBanner, EmptyState, SectionHeader } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { getUploadedFileUrl, useAsyncStaleGuard } from '@/composables'
import { translateError } from '@/i18n'
import { api, loadFailureState, type ApiError } from '@/lib/api'
import { formatDateTime } from '@/lib/formatters'
import type { FeedbackRecord } from '@/types/feedback'

const props = defineProps<{
  open: boolean
  feedbackId: string | null
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  updated: [record: FeedbackRecord]
}>()

const { t, locale } = useI18n()

const record = ref<FeedbackRecord | null>(null)
const isLoading = ref(false)
const loadFailure = ref<'notFound' | 'error' | null>(null)
const isForwarding = ref(false)
const detailGuard = useAsyncStaleGuard()

const canForward = computed(() => {
  const current = record.value
  if (!current || current.category === 'security') return false
  return current.githubStatus === 'pending' || current.githubStatus === 'failed'
})

async function load(id: string | null) {
  const token = detailGuard.beginReplace()
  record.value = null
  loadFailure.value = null
  if (!id) {
    isLoading.value = false
    return
  }
  isLoading.value = true
  try {
    const result = await api.get<FeedbackRecord>(`/feedback/${id}`)
    if (!detailGuard.isCurrent(token)) return
    record.value = result
  } catch (e) {
    if (!detailGuard.isCurrent(token)) return
    loadFailure.value = loadFailureState(e)
  } finally {
    if (detailGuard.isCurrent(token)) isLoading.value = false
  }
}

async function forward() {
  const current = record.value
  if (!current || isForwarding.value) return
  isForwarding.value = true
  try {
    const updated = await api.post<FeedbackRecord>(`/feedback/${current.id}/forward`)
    if (record.value?.id === updated.id) record.value = updated
    emit('updated', updated)
    if (updated.githubStatus === 'sent') {
      toast.success(t('feedback.admin.forwarded'))
    } else {
      toast.error(t('feedback.admin.forwardFailed'))
    }
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isForwarding.value = false
  }
}

watch(() => props.feedbackId, (id) => load(id), { immediate: true })
</script>

<template>
  <Sheet :open="open" @update:open="(value: boolean) => emit('update:open', value)">
    <SheetContent side="right" class="flex size-full flex-col gap-0 overflow-y-auto px-4 sm:max-w-xl sm:px-6">
      <SheetHeader class="text-left pr-8">
        <SheetTitle>{{ t('feedback.admin.detailTitle') }}</SheetTitle>
        <SheetDescription v-if="record">{{ formatDateTime(record.createdAt, locale) }}</SheetDescription>
      </SheetHeader>

      <div v-if="isLoading" class="space-y-4 py-6" aria-busy="true">
        <Skeleton v-for="i in 4" :key="i" class="h-6" />
      </div>

      <EmptyState v-else-if="loadFailure === 'notFound'" compact class="py-6" :message="t('error.notFound')">
        <template #action>
          <Button variant="outline" size="sm" @click="emit('update:open', false)">
            {{ t('common.backToList') }}
          </Button>
        </template>
      </EmptyState>

      <EmptyState v-else-if="loadFailure === 'error'" compact variant="error" @retry="load(feedbackId)" />

      <div v-else-if="record" class="space-y-6 py-6">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-8">
          <div>
            <p class="text-xs text-muted-foreground">{{ t('feedback.admin.createdAt') }}</p>
            <p class="font-medium">{{ formatDateTime(record.createdAt, locale) }}</p>
          </div>
          <div>
            <p class="text-xs text-muted-foreground">{{ t('feedback.admin.callSign') }}</p>
            <p class="font-medium font-mono">{{ record.callSign || '—' }}</p>
          </div>
          <div>
            <p class="text-xs text-muted-foreground">{{ t('feedback.categoryLabel') }}</p>
            <p class="font-medium">{{ t(`feedback.categories.${record.category}.title`) }}</p>
          </div>
          <div>
            <p class="text-xs text-muted-foreground">{{ t('feedback.admin.githubStatus') }}</p>
            <div class="mt-1">
              <FeedbackGithubStatusBadge
                :status="record.githubStatus"
                :issue-number="record.githubIssueNumber"
                :issue-url="record.githubIssueUrl"
              />
            </div>
          </div>
        </div>

        <section>
          <SectionHeader size="sm" class="mb-2" :title="t('feedback.summaryLabel')" />
          <p class="font-medium break-words">{{ record.summary }}</p>
        </section>

        <section>
          <SectionHeader size="sm" class="mb-2" :title="t('feedback.bodyLabel')" />
          <p class="whitespace-pre-wrap break-words text-sm">{{ record.body }}</p>
        </section>

        <AlertBanner
          v-if="record.category === 'security'"
          tone="warning"
          size="sm"
          :message="t('feedback.admin.securityNotForwardable')"
        />

        <section v-if="record.githubError">
          <SectionHeader size="sm" class="mb-2" :title="t('feedback.admin.lastError')" />
          <p class="text-sm break-words text-destructive">{{ record.githubError }}</p>
        </section>

        <div v-if="canForward">
          <Button
            variant="outline"
            :loading="isForwarding"
            @click="forward"
          >
            <Send class="size-4" aria-hidden="true" />
            {{ t('feedback.admin.forward') }}
          </Button>
        </div>

        <template v-if="record.attachmentPaths.length">
          <Separator />
          <section>
            <SectionHeader size="sm" class="mb-2" :title="t('feedback.admin.attachments')" />
            <p class="text-xs text-muted-foreground mb-3">{{ t('feedback.admin.openFullSize') }}</p>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <a
                v-for="(path, index) in record.attachmentPaths"
                :key="path"
                :href="getUploadedFileUrl(path)"
                target="_blank"
                rel="noopener noreferrer"
                class="block overflow-hidden rounded-md border bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <img
                  :src="getUploadedFileUrl(path)"
                  :alt="t('feedback.admin.attachmentAlt', { n: index + 1 })"
                  loading="lazy"
                  class="h-32 w-full object-contain"
                />
              </a>
            </div>
          </section>
        </template>
      </div>
    </SheetContent>
  </Sheet>
</template>
