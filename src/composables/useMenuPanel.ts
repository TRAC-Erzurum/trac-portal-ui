import { ref } from 'vue'
import type { Router } from 'vue-router'

/** History state key marking the entry that the open panel pushed. */
export const MENU_STATE_KEY = 'menuPanel'

const isOpen = ref(false)
/** True while `navigate` is under way, including a pending route leave prompt. */
let leaving = false

export function menuEntryIsCurrent() {
  return window.history.state?.[MENU_STATE_KEY] === true
}

/**
 * Closes the panel and opens `path`; the menu history entry is replaced, not kept. A leave guard
 * runs before the global guards and may wait for the user, so the panel must not step back over its
 * entry meanwhile: that would cancel this navigation.
 */
async function navigate(router: Router, path: string) {
  leaving = true
  isOpen.value = false
  try {
    const { path: toPath, query, hash } = router.resolve(path)
    const failure = menuEntryIsCurrent()
      ? await router.replace({ path: toPath, query, hash, state: { [MENU_STATE_KEY]: false } })
      : await router.push(path)
    // Refused by a leave guard: the page stays, so drop the menu entry.
    if (failure && menuEntryIsCurrent()) router.back()
  } finally {
    leaving = false
  }
}

export function useMenuPanel() {
  return {
    isOpen,
    open: () => { isOpen.value = true },
    close: () => { isOpen.value = false },
    toggle: () => { isOpen.value = !isOpen.value },
    navigate,
    isLeaving: () => leaving,
  }
}
