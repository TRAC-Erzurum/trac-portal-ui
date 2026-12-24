<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { StatusDot } from '@/components/shared'
import { FEEDBACK_GITHUB_STATUS_TONE } from '@/lib/status-tones'
import type { FeedbackGithubStatus } from '@/types/feedback'

const props = defineProps<{
  status: FeedbackGithubStatus
  issueNumber?: number | null
  /** When set and the status is `sent`, the badge links to the GitHub issue (new tab). */
  issueUrl?: string | null
}>()

const { t } = useI18n()

const linkHref = computed(() =>
  props.status === 'sent' && props.issueUrl ? props.issueUrl : null,
)
</script>

<template>
  <a v-if="linkHref" :href="linkHref" target="_blank" rel="noopener noreferrer" class="relative z-10 rounded-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
    <StatusDot :tone="FEEDBACK_GITHUB_STATUS_TONE[status]">
      {{ t(`feedback.admin.status.${status}`) }}<span v-if="issueNumber">#{{ issueNumber }}</span>
      <span class="sr-only">({{ t('feedback.admin.opensInNewTab') }})</span>
    </StatusDot>
  </a>
  <StatusDot v-else :tone="FEEDBACK_GITHUB_STATUS_TONE[status]">
    {{ t(`feedback.admin.status.${status}`) }}
  </StatusDot>
</template>
