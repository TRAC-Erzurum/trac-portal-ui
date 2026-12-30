<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Focus, LocateFixed, Package } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import type { AprsStation } from '@/types/aprs'

defineProps<{
  followed: boolean
  /** Of the selected station; absent for a call sign with several stations. */
  equipment?: AprsStation['equipment']
}>()
const emit = defineEmits<{ follow: []; unfollow: []; center: [] }>()

const { t } = useI18n()
</script>

<template>
  <div class="flex gap-2">
    <Button variant="outline" size="sm" class="flex-1" @click="followed ? emit('unfollow') : emit('follow')">
      <LocateFixed class="size-4" aria-hidden="true" />
      {{ followed ? t('aprs.map.unfollow') : t('aprs.map.follow') }}
    </Button>
    <Button variant="ghost" size="sm" @click="emit('center')">
      <Focus class="size-4" aria-hidden="true" />
      {{ t('aprs.map.center') }}
    </Button>
    <Button v-if="equipment" variant="ghost" size="sm" class="min-w-0 shrink" as-child>
      <RouterLink
        :to="{ path: `/operators/${equipment.operatorId}/inventory`, query: { equipment: equipment.id } }"
        :title="equipment.label"
      >
        <Package class="size-4" aria-hidden="true" />
        <span class="min-w-0 truncate">{{ equipment.label }}</span>
      </RouterLink>
    </Button>
  </div>
</template>
