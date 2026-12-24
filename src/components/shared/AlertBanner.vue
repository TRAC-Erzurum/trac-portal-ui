<script setup lang="ts">
import { computed, type Component, type HTMLAttributes } from 'vue'
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-vue-next'
import { TONE_ALERT_CLASS, type Tone } from '@/lib/tone'
import { cn } from '@/lib/utils'

/** Inline message box for a page, section or form. For short-lived feedback use a toast. */
interface Props {
  tone?: Tone
  /** `sm`: inside forms and sheets (12px text). `md`: page level (14px text). */
  size?: 'sm' | 'md'
  title?: string
  /** Message text. Use the default slot instead for rich content. */
  message?: string
  /** Defaults to an icon that fits the tone. Pass `null` for no icon. */
  icon?: Component | null
  /**
   * `alert` interrupts screen readers, `status` waits, `note` is static content that is not
   * announced. Defaults to `alert` for danger and `status` for the other tones.
   */
  role?: 'alert' | 'status' | 'note'
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<Props>(), {
  tone: 'info',
  size: 'md',
  title: undefined,
  message: undefined,
  icon: undefined,
  role: undefined,
})

defineSlots<{
  /** Message; replaces `message` */
  default?: () => unknown
  /** Buttons or links; below the text on mobile, on the right from `sm` */
  action?: () => unknown
}>()

const DEFAULT_ICON: Record<Tone, Component> = {
  neutral: Info,
  primary: Info,
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  high: TriangleAlert,
  danger: CircleAlert,
}

const iconComponent = computed(() =>
  props.icon === undefined ? DEFAULT_ICON[props.tone] : props.icon,
)
const resolvedRole = computed(() => props.role ?? (props.tone === 'danger' ? 'alert' : 'status'))
</script>

<template>
  <div
    data-slot="alert-banner"
    :role="resolvedRole"
    :class="cn(
      'flex flex-col border sm:flex-row sm:items-center',
      props.size === 'sm' ? 'gap-2 rounded-md px-3 py-2 text-xs' : 'gap-3 rounded-md px-4 py-3 text-sm',
      TONE_ALERT_CLASS[props.tone],
      props.class,
    )"
  >
    <div :class="cn('flex min-w-0 flex-1 items-start', props.size === 'sm' ? 'gap-2' : 'gap-3')">
      <component
        :is="iconComponent"
        v-if="iconComponent"
        :class="cn('shrink-0', props.size === 'sm' ? 'size-4' : 'size-5')"
        aria-hidden="true"
      />
      <div class="min-w-0 flex-1 space-y-0.5 break-words">
        <p v-if="props.title" class="font-medium">{{ props.title }}</p>
        <div v-if="$slots.default || props.message">
          <slot>{{ props.message }}</slot>
        </div>
      </div>
    </div>
    <div v-if="$slots.action" class="flex shrink-0 flex-wrap items-center gap-2 text-foreground">
      <slot name="action" />
    </div>
  </div>
</template>
