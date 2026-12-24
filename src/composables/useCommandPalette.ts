import { readonly, ref } from 'vue'

const isOpen = ref(false)

/** Shared open state of the command palette. */
export function useCommandPalette() {
  function open() {
    isOpen.value = true
  }

  function close() {
    isOpen.value = false
  }

  return { isOpen: readonly(isOpen), open, close }
}
