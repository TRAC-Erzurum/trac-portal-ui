<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { StatusBadge } from '@/components/shared'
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
  <StatusBadge
    v-if="linkHref"
    as="a"
    :tone="FEEDBACK_GITHUB_STATUS_TONE[status]"
    :href="linkHref"
    target="_blank"
    rel="noopener noreferrer"
  >
    {{ t(`feedback.admin.status.${status}`) }}<span v-if="issueNumber">#{{ issueNumber }}</span>
    <span class="sr-only">({{ t('feedback.admin.opensInNewTab') }})</span>
  </StatusBadge>
  <StatusBadge v-else :tone="FEEDBACK_GITHUB_STATUS_TONE[status]">
    {{ t(`feedback.admin.status.${status}`) }}
  </StatusBadge>
</template>
