import type { InjectionKey, Ref } from 'vue'

export interface TooltipTouchContext {
  open: Ref<boolean>
  /** The trigger only explains something: a tap toggles the tooltip instead of a long press. */
  tap: () => boolean
  disabled: () => boolean
  keepOpenOnClick: () => boolean
}

export const tooltipTouchKey: InjectionKey<TooltipTouchContext> = Symbol('tooltip-touch')
