<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChevronDown } from 'lucide-vue-next'
import { Button, type ButtonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** "Load more" button of a list. The caller decides when to show it (`v-if="hasMore"`). */
interface Props {
  loading?: boolean
  /** Defaults to `common.loadMore` */
  label?: string
  size?: ButtonVariants['size']
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  label: undefined,
  size: 'default',
})

const emit = defineEmits<{ 'load-more': [] }>()

const { t } = useI18n()
</script>

<template>
  <Button
    type="button"
    variant="outline"
    :size="props.size"
    :class="cn('trac-load-more-btn', props.class)"
    :loading="props.loading"
    @click="emit('load-more')"
  >
    <ChevronDown v-if="!props.loading" class="h-4 w-4" aria-hidden="true" />
    {{ props.label ?? t('common.loadMore') }}
  </Button>
</template>
