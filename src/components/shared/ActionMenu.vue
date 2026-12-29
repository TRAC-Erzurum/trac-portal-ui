<script setup lang="ts">
import type { Component } from 'vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMediaQuery } from '@vueuse/core'
import { MoreHorizontal } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import IconButton from './IconButton.vue'

export interface ActionMenuItem {
  key: string
  label: string
  icon?: Component
  /** Delete, deactivate, reject: `destructive` button, or a red item after a separator in the menu. */
  destructive?: boolean
  disabled?: boolean
  /**
   * Why the data blocks the action (the user has the permission): disables it and shows the reason,
   * as a tooltip on the button and as a second line in the menu. `\n` separates several reasons.
   */
  disabledReason?: string
  /** Request in progress: spinner on the button, item disabled in the menu. */
  loading?: boolean
  onSelect: () => void
}

/**
 * Actions of a card or a page header (D7). From `lg` up the first `visible` actions are outlined
 * icon + text buttons and the rest sit in a "⋯" menu; below `lg` every action is in the menu.
 * Pass the actions in display order, with "Düzenle" first on cards.
 */
interface Props {
  actions: ActionMenuItem[]
  /** Buttons shown from `lg` up: 1 on cards, at most 2 in page headers. */
  visible?: number
  size?: 'sm' | 'default'
}

const props = withDefaults(defineProps<Props>(), {
  visible: 1,
  size: 'sm',
})

const { t } = useI18n()
const isWide = useMediaQuery('(min-width: 1024px)')

const buttons = computed(() => (isWide.value ? props.actions.slice(0, props.visible) : []))
const menuItems = computed(() => (isWide.value ? props.actions.slice(props.visible) : props.actions))
const menuRegular = computed(() => menuItems.value.filter((a) => !a.destructive))
const menuDestructive = computed(() => menuItems.value.filter((a) => a.destructive))
</script>

<template>
  <div v-if="props.actions.length" class="flex shrink-0 items-center gap-2">
    <template v-for="action in buttons" :key="action.key">
      <!-- A disabled button gets no pointer events, so the wrapper is the tooltip trigger. -->
      <Tooltip v-if="action.disabledReason" tap>
        <TooltipTrigger as-child>
          <span class="inline-flex" tabindex="0">
            <Button type="button" :variant="action.destructive ? 'destructive' : 'outline'" :size="props.size" disabled>
              <component :is="action.icon" v-if="action.icon" class="size-4" aria-hidden="true" />
              {{ action.label }}
            </Button>
          </span>
        </TooltipTrigger>
        <TooltipContent class="max-w-72 whitespace-pre-line">{{ action.disabledReason }}</TooltipContent>
      </Tooltip>
      <Button
        v-else
        type="button"
        :variant="action.destructive ? 'destructive' : 'outline'"
        :size="props.size"
        :disabled="action.disabled"
        :loading="action.loading"
        @click="action.onSelect()"
      >
        <component :is="action.icon" v-if="action.icon" class="size-4" aria-hidden="true" />
        {{ action.label }}
      </Button>
    </template>
    <DropdownMenu v-if="menuItems.length">
      <DropdownMenuTrigger as-child>
        <IconButton variant="outline" :label="t('common.moreActions')" :size="props.size === 'sm' ? 'icon-sm' : 'icon'">
          <MoreHorizontal class="size-4" />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" class="max-w-72">
        <template v-for="(group, index) in [menuRegular, menuDestructive]" :key="index">
          <DropdownMenuSeparator v-if="index === 1 && menuRegular.length && menuDestructive.length" />
          <DropdownMenuItem
            v-for="action in group"
            :key="action.key"
            :variant="action.destructive ? 'destructive' : 'default'"
            :class="cn('cursor-pointer gap-2', action.disabledReason && 'items-start data-[disabled]:opacity-100')"
            :disabled="action.disabled || action.loading || !!action.disabledReason"
            @select="action.onSelect()"
          >
            <component :is="action.icon" v-if="action.icon" :class="cn('size-4', action.disabledReason && 'mt-0.5 opacity-50')" aria-hidden="true" />
            <span v-if="action.disabledReason" class="flex min-w-0 flex-col">
              <span class="opacity-50">{{ action.label }}</span>
              <span class="text-xs whitespace-pre-line text-muted-foreground">{{ action.disabledReason }}</span>
            </span>
            <template v-else>{{ action.label }}</template>
          </DropdownMenuItem>
        </template>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
</template>
