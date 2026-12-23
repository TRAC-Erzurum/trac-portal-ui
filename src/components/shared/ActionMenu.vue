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
import IconButton from './IconButton.vue'

export interface ActionMenuItem {
  key: string
  label: string
  icon?: Component
  /** Delete, deactivate, reject: `destructive` button, or a red item after a separator in the menu. */
  destructive?: boolean
  disabled?: boolean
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
    <Button
      v-for="action in buttons"
      :key="action.key"
      type="button"
      :variant="action.destructive ? 'destructive' : 'outline'"
      :size="props.size"
      :disabled="action.disabled"
      :loading="action.loading"
      @click="action.onSelect()"
    >
      <component :is="action.icon" v-if="action.icon && !action.loading" class="h-4 w-4" aria-hidden="true" />
      {{ action.label }}
    </Button>
    <DropdownMenu v-if="menuItems.length">
      <DropdownMenuTrigger as-child>
        <IconButton :label="t('common.moreActions')" :size="props.size === 'sm' ? 'icon-sm' : 'icon'">
          <MoreHorizontal class="h-4 w-4" />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          v-for="action in menuRegular"
          :key="action.key"
          class="cursor-pointer gap-2"
          :disabled="action.disabled || action.loading"
          @select="action.onSelect()"
        >
          <component :is="action.icon" v-if="action.icon" class="h-4 w-4" aria-hidden="true" />
          {{ action.label }}
        </DropdownMenuItem>
        <DropdownMenuSeparator v-if="menuRegular.length && menuDestructive.length" />
        <DropdownMenuItem
          v-for="action in menuDestructive"
          :key="action.key"
          class="cursor-pointer gap-2 text-destructive-strong"
          :disabled="action.disabled || action.loading"
          @select="action.onSelect()"
        >
          <component :is="action.icon" v-if="action.icon" class="h-4 w-4" aria-hidden="true" />
          {{ action.label }}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
</template>
