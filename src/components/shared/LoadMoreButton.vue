<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChevronDown } from 'lucide-vue-next'
import { Button, type ButtonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** "Load more" button of a list. The caller decides when to show it (`v-if="hasMore"`). */
interface Props {
  loading?: boolean
  /** The last load failed: shows an inline error and turns the button into a retry. */
  failed?: boolean
  /** Defaults to `common.loadMore` */
  label?: string
  size?: ButtonVariants['size']
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  failed: false,
  label: undefined,
  size: 'default',
})

const emit = defineEmits<{ 'load-more': [] }>()

const { t } = useI18n()
</script>

<template>
  <p v-if="props.failed" role="alert" class="mb-2 text-center text-sm text-destructive">{{ t('common.error') }}</p>
  <Button
    type="button"
    variant="outline"
    :size="props.size"
    :class="cn('trac-load-more-btn', props.class)"
    :loading="props.loading"
    @click="emit('load-more')"
  >
    <ChevronDown class="size-4" aria-hidden="true" />
    {{ props.failed ? t('common.retry') : (props.label ?? t('common.loadMore')) }}
  </Button>
</template>
