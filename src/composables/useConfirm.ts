import { readonly, shallowRef } from 'vue'

export interface ConfirmOptions {
  /** Defaults to `common.confirmTitle` */
  title?: string
  description?: string
  /** Defaults to `common.confirm` */
  confirmLabel?: string
  /** Defaults to `common.cancel` */
  cancelLabel?: string
  destructive?: boolean
}

export interface ConfirmRequest {
  id: number
  options: ConfirmOptions
}

let nextId = 1
let settleCurrent: ((confirmed: boolean) => void) | null = null
let hostCount = 0
const request = shallowRef<ConfirmRequest | null>(null)

function settle(confirmed: boolean) {
  const resolve = settleCurrent
  settleCurrent = null
  request.value = null
  resolve?.(confirmed)
}

function confirm(options: ConfirmOptions | string): Promise<boolean> {
  // Only one question at a time: a new one answers the previous one with "no".
  settle(false)

  if (hostCount === 0) {
    console.error('useConfirm: ConfirmDialogHost is not mounted; the request was declined.')
    return Promise.resolve(false)
  }

  return new Promise<boolean>((resolve) => {
    settleCurrent = resolve
    request.value = {
      id: nextId++,
      options: typeof options === 'string' ? { description: options } : options,
    }
  })
}

/**
 * Promise-based replacement for the native `confirm()`:
 * `if (!(await confirm(t('...')))) return`.
 * Resolves to `true` only when the confirm button is pressed; Cancel, Escape and a newer request
 * resolve to `false`. It never rejects.
 */
export function useConfirm(): (options: ConfirmOptions | string) => Promise<boolean> {
  return confirm
}

/** For `ConfirmDialogHost` only. */
export function useConfirmHost() {
  return {
    request: readonly(request),
    settle,
    register() {
      hostCount++
    },
    unregister() {
      hostCount--
      if (hostCount === 0) settle(false)
    },
  }
}
