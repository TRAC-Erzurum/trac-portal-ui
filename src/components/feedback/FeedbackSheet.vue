<script setup lang="ts">
import { useFormValidation } from '@/composables'
import { translateError } from '@/i18n'
import type { ApiError } from '@/lib/api'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Bug, HelpCircle, Lock, Paperclip, Sparkles, Wrench } from 'lucide-vue-next'
import Captcha from '@/components/Captcha.vue'
import FeedbackMarkdownField from '@/components/feedback/FeedbackMarkdownField.vue'
import { AlertBanner, FormField, FormSheet, GithubMarkIcon } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  useFeedbackStore,
  type FeedbackCategoryUi,
} from '@/stores/feedback'
import { useAppVersion } from '@/composables'
import { api } from '@/lib/api'
import type { FeedbackSubmitResponse } from '@/types/feedback'

const { t } = useI18n()
const feedbackStore = useFeedbackStore()
const { githubIssuesUrl, githubRepoUrl } = useAppVersion()

const captchaToken = ref('')
const isSubmitting = ref(false)

const githubHref = computed(
  () => githubIssuesUrl.value || githubRepoUrl.value || '',
)

const categoryItems: {
  value: FeedbackCategoryUi
  icon: typeof Bug
}[] = [
  { value: 'bug', icon: Bug },
  { value: 'enhancement', icon: Sparkles },
  { value: 'improvement', icon: Wrench },
  { value: 'question', icon: HelpCircle },
  { value: 'security', icon: Lock },
]

const attachments = ref<File[]>([])

watch(
  () => feedbackStore.sheetOpen,
  (open) => {
    if (open) {
      captchaToken.value = ''
      attachments.value = []
    }
  },
)

const { errorOf, touchField, submitForm, resetValidation } = useFormValidation({
  category: [() => !!feedbackStore.category || t('form.validation.required')],
  summary: [() => !!feedbackStore.summary.trim() || t('form.validation.required')],
  body: [() => !!feedbackStore.body.trim() || t('form.validation.required')],
})
watch(() => feedbackStore.sheetOpen, resetValidation)

function onFilesChange(e: Event) {
  const input = e.target as HTMLInputElement
  const list = input.files ? Array.from(input.files) : []
  const next = [...attachments.value, ...list].slice(0, 3)
  attachments.value = next
  input.value = ''
}

function removeAttachment(i: number) {
  attachments.value = attachments.value.filter((_, idx) => idx !== i)
}

async function submit() {
  if (isSubmitting.value || !submitForm() || !feedbackStore.category) return
  isSubmitting.value = true
  try {
    const fd = new FormData()
    fd.append('category', feedbackStore.category)
    fd.append('summary', feedbackStore.summary.trim())
    fd.append('body', feedbackStore.body.trim())
    fd.append('captchaToken', captchaToken.value)
    for (const f of attachments.value) {
      fd.append('attachments', f)
    }
    await api.post<FeedbackSubmitResponse>('/feedback', fd)
    toast.success(t('feedback.submitted'))
    feedbackStore.closeSheet()
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <FormSheet
    :open="feedbackStore.sheetOpen"
    :title="t('feedback.sheetTitle')"
    :submit-label="t('feedback.submit')"
    :submitting="isSubmitting"
    body-class="space-y-6 overscroll-contain"
    @update:open="feedbackStore.setSheetOpen"
    @submit="submit"
  >
    <p class="text-sm text-muted-foreground leading-relaxed">
      {{ t('feedback.intro') }}
      <a
        v-if="githubHref"
        :href="githubHref"
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline ml-1"
      >
        <GithubMarkIcon class="size-3.5 shrink-0" />
        {{ t('feedback.openOnGithub') }}
      </a>
    </p>

    <FormField
      group
      required
      :label="t('feedback.categoryLabel')"
      label-class="text-xs text-muted-foreground font-normal"
      :hint="feedbackStore.category ? undefined : t('feedback.categoryRequiredHint')"
      :error="feedbackStore.category ? undefined : errorOf('category')"
      @blur="touchField('category')"
    >
      <div
        class="grid grid-cols-1 gap-2 sm:grid-cols-2"
        role="radiogroup"
            :aria-label="t('feedback.categoryLabel')"
        aria-required="true"
      >
        <button
          v-for="item in categoryItems"
          :key="item.value"
          type="button"
          role="radio"
          :aria-checked="feedbackStore.category === item.value"
          class="flex items-start gap-2 rounded-lg border p-3 text-left transition-colors hover:bg-muted/40 aria-checked:border-primary aria-checked:bg-primary/5 aria-checked:hover:bg-primary/5"
          @click="feedbackStore.category = item.value"
        >
          <component :is="item.icon" class="size-4 mt-0.5 shrink-0 text-muted-foreground" />
          <span class="text-sm">
            <span class="font-medium block">{{ t(`feedback.categories.${item.value}.title`) }}</span>
            <span class="text-xs text-muted-foreground block mt-0.5">
              {{ t(`feedback.categories.${item.value}.hint`) }}
            </span>
          </span>
        </button>
      </div>
        </FormField>

    <AlertBanner
      v-if="feedbackStore.category === 'security'"
      tone="warning"
      size="sm"
      :message="t('feedback.securityWarning')"
    />

        <FormField id="fb-summary" v-slot="{ field }" :label="t('feedback.summaryLabel')"
          required
          :error="feedbackStore.summary.trim() ? undefined : errorOf('summary')"
          @blur="touchField('summary')">
      <Input
        v-bind="field"
        v-model="feedbackStore.summary"
        maxlength="120"
        :placeholder="t('feedback.summaryPlaceholder')"
      />
    </FormField>

    <FeedbackMarkdownField
      v-model="feedbackStore.body"
      input-id="fb-body"
      :label="t('feedback.bodyLabel')"
      :placeholder="t('feedback.bodyPlaceholder')"
          required
          :error="feedbackStore.body.trim() ? undefined : errorOf('body')"
          @blur="touchField('body')"
    >
      <template #footer>
        <div class="px-3 py-2">
          <label
            for="fb-files"
            class="flex cursor-pointer items-center gap-2 rounded-md text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <Paperclip class="size-3.5 shrink-0 opacity-70" aria-hidden="true" />
            <span>{{ t('feedback.attachFilesHint') }}</span>
          </label>
          <input
            id="fb-files"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            class="sr-only"
            :aria-label="t('feedback.attachmentsLabel')"
            @change="onFilesChange"
          />
          <ul
            v-if="attachments.length"
            class="mt-2 space-y-1.5 border-t pt-2 text-xs text-muted-foreground"
          >
            <li
              v-for="(f, i) in attachments"
              :key="i"
              class="flex items-center justify-between gap-2"
            >
              <span class="min-w-0 truncate">{{ f.name }}</span>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                class="shrink-0"
                @click="removeAttachment(i)"
              >
                {{ t('feedback.removeFile') }}
              </Button>
            </li>
          </ul>
        </div>
      </template>
    </FeedbackMarkdownField>

    <Captcha v-model="captchaToken" />
  </FormSheet>
</template>
