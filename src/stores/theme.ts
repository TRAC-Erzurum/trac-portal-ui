import { defineStore } from 'pinia'
import { ref } from 'vue'

export type ThemeMode = 'dark' | 'light' | 'system'

export type Transparency = 'auto' | 'off'

const STORAGE_KEY = 'trac-theme'
const TRANSPARENCY_KEY = 'trac-transparency'
const MODE_CYCLE: ThemeMode[] = ['system', 'dark', 'light']

export const useThemeStore = defineStore('theme', () => {
  const mode = ref<ThemeMode>('system')
  const effectiveTheme = ref<'dark' | 'light'>('dark')

  const transparency = ref<Transparency>('auto')
  let reducedTransparency: MediaQueryList | undefined

  function applyTransparency() {
    const supported =
      typeof CSS !== 'undefined' &&
      (CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)'))
    const glass = transparency.value === 'auto' && supported && !reducedTransparency?.matches
    document.documentElement.classList.toggle('glass-off', !glass)
  }

  function setTransparency(value: Transparency) {
    transparency.value = value
    localStorage.setItem(TRANSPARENCY_KEY, value)
    applyTransparency()
  }

  function getSystemTheme(): 'dark' | 'light' {
    try {
      return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
    } catch {
      return 'dark'
    }
  }

  function applyTheme(themeMode: ThemeMode) {
    const next = themeMode === 'system' ? getSystemTheme() : themeMode
    effectiveTheme.value = next
    if (next === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }

  function setMode(newMode: ThemeMode) {
    mode.value = newMode
    localStorage.setItem(STORAGE_KEY, newMode)
    applyTheme(newMode)
  }

  function cycleMode() {
    const next = MODE_CYCLE[(MODE_CYCLE.indexOf(mode.value) + 1) % MODE_CYCLE.length]
    if (next) setMode(next)
  }

  function initialize() {
    transparency.value = localStorage.getItem(TRANSPARENCY_KEY) === 'off' ? 'off' : 'auto'
    reducedTransparency = window.matchMedia('(prefers-reduced-transparency: reduce)')
    reducedTransparency.addEventListener('change', applyTransparency)
    applyTransparency()

    const saved = localStorage.getItem(STORAGE_KEY) as ThemeMode | null
    if (saved && ['dark', 'light', 'system'].includes(saved)) {
      mode.value = saved
    } else {
      localStorage.setItem(STORAGE_KEY, mode.value)
    }
    applyTheme(mode.value)

    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (mode.value === 'system') {
        applyTheme('system')
      }
    })
  }

  return {
    mode,
    effectiveTheme,
    setMode,
    cycleMode,
    transparency,
    setTransparency,
    initialize
  }
})
