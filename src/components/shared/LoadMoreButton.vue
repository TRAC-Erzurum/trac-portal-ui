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
    :disabled="props.loading"
    :aria-busy="props.loading || undefined"
    @click="emit('load-more')"
  >
    <ChevronDown v-if="!props.loading" class="mr-2 h-4 w-4" aria-hidden="true" />
    {{ props.loading ? t('common.loading') : (props.label ?? t('common.loadMore')) }}
  </Button>
</template>
