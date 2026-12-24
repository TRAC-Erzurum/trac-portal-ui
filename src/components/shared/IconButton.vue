<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/**
 * Icon-only button: `outline` for an action on a record (row, card, page header), `destructive` for delete,
 * `ghost` for screen utilities, `overlay`/`floating` over images and carousels. `label` is as its `aria-label` and
 * Tooltip. Put the icon in the default slot. Other attributes (`@click`, `disabled`, `as`, `to`)
 * go to the `Button`.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Accessible name and tooltip text */
  label: string
  variant?: 'ghost' | 'outline' | 'destructive' | 'overlay' | 'floating'
  size?: 'icon-xs' | 'icon-sm' | 'icon' | 'icon-lg'
  type?: 'button' | 'submit'
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'ghost',
  size: 'icon-sm',
  type: 'button',
  class: undefined,
})
</script>

<template>
  <Tooltip>
    <TooltipTrigger as-child>
      <Button
        v-bind="$attrs"
        :type="props.type"
        :variant="props.variant"
        :size="props.size"
        :class="props.class"
        :aria-label="props.label"
      >
        <slot />
      </Button>
    </TooltipTrigger>
    <TooltipContent>{{ props.label }}</TooltipContent>
  </Tooltip>
</template>
