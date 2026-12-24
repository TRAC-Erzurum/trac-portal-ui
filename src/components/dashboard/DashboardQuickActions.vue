<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Plus, Radio, Search, Upload } from 'lucide-vue-next'
import { TileGrid, type TileGridItem } from '@/components/shared'
import { useAuthStore } from '@/stores/auth'

const props = defineProps<{
  /** "Çevrim oluştur" is a tile only while the çevrim block shows a çevrim (it has its own button otherwise). */
  hasFeaturedNet: boolean
}>()

const emit = defineEmits<{ 'create-net': [] }>()

const { t } = useI18n()
const authStore = useAuthStore()

const tiles = computed<TileGridItem[]>(() => {
  const items: TileGridItem[] = []
  if (authStore.hasOperator) {
    items.push(
      { key: 'qso', label: t('home.quick.addQso'), icon: Plus, to: '/logbook?create=1' },
      { key: 'adif', label: t('home.quick.importAdif'), icon: Upload, to: '/logbook?import=1' },
    )
  }
  if (authStore.hasRole('volunteer')) {
    items.push({ key: 'operator', label: t('home.quick.findOperator'), icon: Search, to: '/operators' })
  }
  if (authStore.hasRole('member') && props.hasFeaturedNet) {
    items.push({ key: 'net', label: t('home.quick.createNet'), icon: Radio })
  }
  return items
})
</script>

<template>
  <div v-if="tiles.length > 0">
    <p class="mb-2 text-xs text-muted-foreground">{{ t('home.quick.title') }}</p>
    <TileGrid :items="tiles" :label="t('home.quick.title')" @select="emit('create-net')" />
  </div>
</template>
