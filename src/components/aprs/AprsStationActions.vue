<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Focus, LocateFixed } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'

defineProps<{ followed: boolean }>()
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
  </div>
</template>
