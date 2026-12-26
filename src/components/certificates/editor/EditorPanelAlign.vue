<script setup lang="ts">
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { AlignHorizontalJustifyCenter } from 'lucide-vue-next'
import SegmentedControl from '@/components/shared/SegmentedControl.vue'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import type { EditorElement } from './editor-types'

defineProps<{ element: EditorElement; snap: boolean }>()

const emit = defineEmits<{
  center: []
  'update:textAlign': [value: EditorElement['textAlign']]
  'update:snap': [value: boolean]
}>()

const { t } = useI18n()
const id = useId()
</script>

<template>
  <div class="space-y-3">
    <Button variant="outline" class="w-full" @click="emit('center')">
      <AlignHorizontalJustifyCenter />
      {{ t('certificates.editor.centerOnPage') }}
    </Button>
    <SegmentedControl
      :model-value="element.textAlign"
      :aria-label="t('certificates.textAlign')"
      :options="[
        { value: 'left', label: t('certificates.alignLeft') },
        { value: 'center', label: t('certificates.alignCenter') },
        { value: 'right', label: t('certificates.alignRight') },
      ]"
      @update:model-value="emit('update:textAlign', $event as EditorElement['textAlign'])"
    />
    <div class="flex items-center gap-2">
      <Checkbox :id="id" :model-value="snap" @update:model-value="emit('update:snap', $event === true)" />
      <Label :for="id">{{ t('certificates.editor.snap') }}</Label>
    </div>
  </div>
</template>
