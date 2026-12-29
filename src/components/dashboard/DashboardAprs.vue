<script setup lang="ts">
/** APRS on the dashboard: a way to turn it on, or the viewer's own devices. */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Satellite } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import DashboardAprsDevices from './DashboardAprsDevices.vue'
import type { DashboardMapMarker } from './DashboardMap.vue'
import { useAprs } from '@/composables'

const props = defineProps<{
  /** Another block already shows the devices on its map. */
  hideMap: boolean
}>()
const emit = defineEmits<{ markers: [markers: DashboardMapMarker[]] }>()

const { t } = useI18n()
const { me, refresh } = useAprs()
void refresh()

const off = computed(() => !!me.value && !me.value.consentAcceptedAt)
</script>

<template>
  <!-- `me` stays null for those who cannot use APRS. -->
  <div v-if="me" class="flex flex-col *:flex-1">
    <Card v-if="off" class="gap-0 px-3 py-2">
      <div class="flex items-center justify-between gap-2">
        <p class="flex min-w-0 items-center gap-2 text-sm font-medium">
          <Satellite class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          {{ t('aprs.dashboard.off') }}
        </p>
        <Button as-child variant="outline" size="sm">
          <RouterLink :to="{ path: '/account', query: { tab: 'aprs' } }">{{ t('aprs.dashboard.turnOn') }}</RouterLink>
        </Button>
      </div>
      <div data-grow class="flex-1" />
    </Card>
    <DashboardAprsDevices
      v-else
      :devices="me.devices"
      :hide-map="props.hideMap"
      @markers="emit('markers', $event)"
    />
  </div>
</template>
