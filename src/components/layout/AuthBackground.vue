<script setup lang="ts">
/** Static, decorative field map behind the auth pages (root issue #195, D192). */
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { drawTopo, observeTopo } from '@/components/landing/topoCanvas'
import { useThemeStore } from '@/stores/theme'

const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F']
const ROWS = [1, 2, 3, 4]

const themeStore = useThemeStore()
const canvas = ref<HTMLCanvasElement>()
let stopObserving: (() => void) | undefined

onMounted(() => {
  if (canvas.value) stopObserving = observeTopo(canvas.value, { overlays: false })
})
onUnmounted(() => stopObserving?.())

// The colors are read when drawing, so draw again once the theme class has changed.
watch(
  () => themeStore.effectiveTheme,
  () => {
    if (canvas.value) drawTopo(canvas.value, { overlays: false })
  },
  { flush: 'post' },
)
</script>

<template>
  <div class="auth-map fixed inset-0 -z-10 pointer-events-none select-none" aria-hidden="true">
    <canvas ref="canvas" class="absolute inset-0 size-full opacity-50" />
    <div class="absolute inset-0 grid grid-cols-6">
      <span
        v-for="column in COLUMNS"
        :key="column"
        class="border-r border-foreground/10 last:border-r-0 pt-1 text-center font-mono text-xs text-muted-foreground/70"
      >
        {{ column }}
      </span>
    </div>
    <div class="absolute inset-0 grid grid-rows-4">
      <span
        v-for="row in ROWS"
        :key="row"
        class="flex items-center border-b border-foreground/10 last:border-b-0 pl-1.5 font-mono text-xs text-muted-foreground/70"
      >
        {{ row }}
      </span>
    </div>
  </div>
</template>

<style>
/* Field-map drawing colors: literal on purpose, see docs/conventions/design-system.md. */
.auth-map {
  --lp-paper: var(--background);
  --lp-sand: #e2d9bd;
  --lp-contour: #9c8055;
}

.dark .auth-map {
  --lp-sand: #262a23;
  --lp-contour: #7d6a49;
}
</style>
