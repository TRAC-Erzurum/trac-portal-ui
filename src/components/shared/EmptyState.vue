<script setup lang="ts">
import type { Component, HTMLAttributes } from 'vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { AlertTriangle } from 'lucide-vue-next'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

/**
 * Placeholder for a list, section or search that has nothing to show, or whose load failed.
 * `variant="error"` shows a warning icon, the title "Yüklenemedi" and a "Tekrar dene" button that emits `retry`.
 */
interface Props {
  icon?: Component
  /** Optional heading above the message. Most empty states only need `message`. Defaults to `common.error` for `variant="error"`. */
  title?: string
  message?: string
  /** Less padding and a smaller icon, for panels, sheets and cards. */
  compact?: boolean
  /** `empty` (default): nothing to show. `error`: the load failed; shows a retry button. */
  variant?: 'empty' | 'error'
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<Props>(), {
  icon: undefined,
  title: undefined,
  message: undefined,
  compact: false,
  variant: 'empty',
})

const emit = defineEmits<{
  /** "Tekrar dene" was clicked (`variant="error"` only) */
  retry: []
}>()

defineSlots<{
  /** Message; replaces `message` */
  default?: () => unknown
  /** Button(s) below the message */
  action?: () => unknown
}>()

const { t } = useI18n()

const isError = computed(() => props.variant === 'error')
const icon = computed(() => (isError.value ? AlertTriangle : props.icon))
const title = computed(() => props.title ?? (isError.value ? t('common.error') : undefined))
</script>

<template>
  <div
    data-slot="empty-state"
    :role="isError ? 'alert' : undefined"
    :class="cn('text-center text-sm text-muted-foreground', props.compact ? 'py-6' : 'py-8', props.class)"
  >
    <component
      :is="icon"
      v-if="icon"
      :class="cn(
        'mx-auto mb-2',
        isError ? 'text-destructive-strong' : 'text-muted-foreground/50',
        props.compact ? 'size-6' : 'size-8',
      )"
      aria-hidden="true"
    />
    <p v-if="title" class="mb-1 font-medium text-foreground">{{ title }}</p>
    <div v-if="$slots.default || props.message">
      <slot>{{ props.message }}</slot>
    </div>
    <div v-if="$slots.action || isError" class="mt-3 flex flex-wrap items-center justify-center gap-2 text-foreground">
      <slot name="action" />
      <Button v-if="isError" variant="outline" size="sm" @click="emit('retry')">
        {{ t('common.retry') }}
      </Button>
    </div>
  </div>
</template>
