<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMediaQuery } from '@vueuse/core'
import { Edit, Trash2 } from 'lucide-vue-next'
import { ListRow, type ActionMenuItem } from '@/components/shared'
import type { CertificateTemplate } from './CertificateTemplateCard.vue'

const props = defineProps<{ template: CertificateTemplate; canManage: boolean }>()
const emit = defineEmits<{ edit: [template: CertificateTemplate]; delete: [template: CertificateTemplate]; select: [template: CertificateTemplate] }>()
const { t } = useI18n()
const isWide = useMediaQuery('(min-width: 1024px)')
const imageUrl = computed(() => {
  if (!props.template.imagePath) return ''
  if (props.template.imagePath.startsWith('http')) return props.template.imagePath
  return `${(import.meta.env.VITE_API_URL || '').replace(/\/api$/, '')}${props.template.imagePath}`
})
const actions = computed<ActionMenuItem[]>(() => props.canManage ? [
  { key: 'edit', label: t('common.edit'), icon: Edit, onSelect: () => emit('edit', props.template) },
  { key: 'delete', label: t('common.delete'), icon: Trash2, destructive: true, onSelect: () => emit('delete', props.template) },
] : [])
</script>

<template>
  <ListRow :title="template.name" :media="{ src: imageUrl, alt: template.name, side: 'left' }" :menu="actions" :clickable="canManage && !isWide" @select="emit('select', template)" />
</template>
