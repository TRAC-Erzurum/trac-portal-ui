<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ListRow, RowLinkButton } from '@/components/shared'
import { INACTIVE_TONE } from '@/lib/status-tones'

interface CallSign { id: string; callSign: string; isDefault: boolean }
interface Props { id: string; name: string; type: 'branch' | 'representative'; isHeadquarters: boolean; isActive: boolean; callSigns: CallSign[] }
const props = defineProps<Props>()
const { t } = useI18n()
const subtitle = computed(() => [
  props.type === 'branch' ? t('branches.typeBranch') : t('branches.typeRepresentative'),
  props.callSigns.map((item) => item.callSign).join(', '),
  props.isHeadquarters ? t('branches.headquarters') : '',
].filter(Boolean).join(' · '))
const status = computed(() => props.isActive ? [] : [{ label: t('branches.deleted'), tone: INACTIVE_TONE }])
</script>

<template>
  <ListRow :title="name" :subtitle="subtitle" :status="status" :dimmed="!isActive">
    <template #actions>
      <RowLinkButton :to="`/branches/${id}`" :label="t('common.detail')" />
    </template>
  </ListRow>
</template>
