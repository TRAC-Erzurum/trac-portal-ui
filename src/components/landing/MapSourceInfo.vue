<script setup lang="ts">
import { onClickOutside, useEventListener } from '@vueuse/core'
import { ref, useId, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const id = useId()

const open = ref(false)
const root = useTemplateRef<HTMLElement>('root')
const button = useTemplateRef<HTMLButtonElement>('button')

function hover(event: PointerEvent, value: boolean) {
  // Touch fires these around a tap; there the tap itself opens the popover.
  if (event.pointerType === 'mouse') open.value = value
}

function focusOut(event: FocusEvent) {
  if (!root.value?.contains(event.relatedTarget as Node | null)) open.value = false
}

onClickOutside(root, () => (open.value = false))

useEventListener(document, 'keydown', (event) => {
  if (event.key !== 'Escape' || !open.value) return
  // Focus first: focusing the button opens the popover again.
  if (root.value?.contains(document.activeElement)) button.value?.focus()
  open.value = false
})
</script>

<template>
  <div
    ref="root"
    class="lp-src"
    @pointerenter="hover($event, true)"
    @pointerleave="hover($event, false)"
    @focusin="open = true"
    @focusout="focusOut"
  >
    <!-- Keeps focus on the button when the popover is clicked, so it stays open. -->
    <div v-show="open" :id="id" class="lp-src-pop" @mousedown.prevent>
      <p>
        {{ t('landing.mapSource.text') }}
        <a href="https://gadm.org" target="_blank" rel="noopener noreferrer">gadm.org</a>
      </p>
    </div>
    <button
      ref="button"
      type="button"
      class="lp-src-btn"
      :aria-label="t('landing.mapSource.label')"
      :aria-expanded="open"
      :aria-controls="id"
      @click="open = true"
    >
      <span aria-hidden="true">i</span>
    </button>
  </div>
</template>
