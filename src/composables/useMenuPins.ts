import { computed, ref, type Ref } from 'vue'
import type { NavItem } from './useNavItems'

const STORAGE_KEY = 'trac-menu-pins'
const MAX_PINS = 3
/** Used until the user changes the pins; the first three visible ones apply. */
const DEFAULT_PINS = [
  'inventory',
  'logbook',
  'certificates',
  'nets',
  'disasters',
  'contests',
  'communication-channels',
]

function read(): string[] | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    return Array.isArray(value) ? value.filter((key): key is string => typeof key === 'string') : null
  } catch {
    return null
  }
}

const stored = ref(read())

/** Sections pinned in the narrow Menü card. `sections` are the items the user can see. */
export function useMenuPins(sections: Ref<NavItem[]>) {
  const pins = computed(() =>
    (stored.value ?? DEFAULT_PINS)
      .flatMap((key) => sections.value.find((item) => item.key === key) ?? [])
      .slice(0, MAX_PINS),
  )

  const isPinned = (key: string) => pins.value.some((item) => item.key === key)
  const canPin = computed(() => pins.value.length < MAX_PINS)

  function togglePin(key: string) {
    const keys = pins.value.map((item) => item.key)
    if (keys.includes(key)) stored.value = keys.filter((pinned) => pinned !== key)
    else if (keys.length < MAX_PINS) stored.value = [...keys, key]
    else return
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored.value))
  }

  return { pins, isPinned, canPin, togglePin }
}
