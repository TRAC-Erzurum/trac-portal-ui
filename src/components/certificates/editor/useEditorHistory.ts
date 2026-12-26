import { computed, shallowRef } from 'vue'

const COALESCE_MS = 1000

/** Undo/redo over snapshots of the editor state (D229). */
export function useEditorHistory<T>(read: () => T, write: (value: T) => void, limit = 50) {
  const past = shallowRef<string[]>([])
  const future = shallowRef<string[]>([])
  let lastKey = ''
  let lastAt = 0

  /**
   * Call before a change. Changes with the same `key` in quick succession (typing, picking a
   * color) are one step.
   */
  function record(key = '') {
    const now = Date.now()
    const sameBurst = key !== '' && key === lastKey && now - lastAt < COALESCE_MS
    lastKey = key
    lastAt = now
    future.value = []
    if (sameBurst) return
    past.value = [...past.value, JSON.stringify(read())].slice(-limit)
  }

  function step(from: typeof past, to: typeof past) {
    const snapshot = from.value[from.value.length - 1]
    if (snapshot === undefined) return
    lastKey = ''
    from.value = from.value.slice(0, -1)
    to.value = [...to.value, JSON.stringify(read())]
    write(JSON.parse(snapshot) as T)
  }

  return {
    record,
    undo: () => step(past, future),
    redo: () => step(future, past),
    reset() {
      past.value = []
      future.value = []
      lastKey = ''
    },
    canUndo: computed(() => past.value.length > 0),
    canRedo: computed(() => future.value.length > 0),
  }
}
