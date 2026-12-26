<script setup lang="ts">
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { EditorElement } from './editor-types'

defineProps<{ element: EditorElement }>()

const emit = defineEmits<{ 'update:content': [value: string] }>()

const { t } = useI18n()
const id = useId()
</script>

<template>
  <div v-if="element.type === 'static'" class="space-y-1">
    <Label :for="id">{{ t('certificates.editor.text') }}</Label>
    <Input :id="id" :model-value="element.content ?? ''" @update:model-value="emit('update:content', String($event))" />
  </div>
  <p v-else class="text-sm">
    <span class="text-muted-foreground">{{ t('certificates.editor.field') }}:</span>
    {{ t(`certificates.placeholders.${element.placeholderKey}`) }}
  </p>
</template>
