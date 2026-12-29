<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Plus, Satellite } from 'lucide-vue-next'
import AprsDeviceSheet from '@/components/aprs/AprsDeviceSheet.vue'
import AprsSymbol from '@/components/aprs/AprsSymbol.vue'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import EditEquipmentSheet from '@/components/inventory/EditEquipmentSheet.vue'
import EquipmentDetailSheet from '@/components/inventory/EquipmentDetailSheet.vue'
import { EmptyState, FormField, ListRow, StatusDot } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { useAprs, useConfirm, useFormat } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import type { AprsDevice } from '@/types/aprs'

const { t } = useI18n()
const { dateTime } = useFormat()
const confirm = useConfirm()
const { me, refresh } = useAprs()

const accepted = ref(false)
const isSaving = ref(false)

async function enable() {
  isSaving.value = true
  try {
    await api.put('/aprs/me/consent', { accept: true })
    await refresh()
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isSaving.value = false
  }
}

async function disable() {
  const confirmed = await confirm({
    description: t('aprs.disableConfirm'),
    confirmLabel: t('aprs.disable'),
    destructive: true,
  })
  if (!confirmed) return
  isSaving.value = true
  try {
    await api.delete('/aprs/me/consent')
    accepted.value = false
    await refresh()
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isSaving.value = false
  }
}

const showDeviceSheet = ref(false)
const editingDeviceId = ref<string | null>(null)
const editingDevice = computed(() => me.value?.devices.find((d) => d.id === editingDeviceId.value) ?? null)

function openSheet(device: AprsDevice | null) {
  editingDeviceId.value = device?.id ?? null
  showDeviceSheet.value = true
}

const detailEquipmentId = ref<string | null>(null)
const editingEquipmentId = ref<string | null>(null)

function editEquipment(id: string) {
  detailEquipmentId.value = null
  editingEquipmentId.value = id
}

async function equipmentChanged() {
  editingEquipmentId.value = null
  await refresh()
}
</script>

<template>
  <template v-if="me">
    <div v-if="!me.consentAcceptedAt" class="space-y-4">
      <FormField v-slot="{ field }" :label="t('aprs.consent')" inline>
        <Tooltip tap disable-closing-trigger>
          <TooltipTrigger as-child>
            <Checkbox v-bind="field" v-model="accepted" />
          </TooltipTrigger>
          <TooltipContent class="max-w-64">{{ t('aprs.consentTooltip') }}</TooltipContent>
        </Tooltip>
      </FormField>
      <Button :disabled="!accepted" :loading="isSaving" @click="enable">{{ t('aprs.enable') }}</Button>
    </div>

    <div v-else class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <StatusDot v-if="me.connectionState" :tone="me.connectionState === 'connected' ? 'success' : 'neutral'">
          {{ t(`aprs.connection.${me.connectionState}`) }}
        </StatusDot>
        <div class="ml-auto flex flex-wrap gap-2">
          <Button variant="outline" size="sm" :loading="isSaving" @click="disable">{{ t('aprs.disable') }}</Button>
          <Button size="sm" @click="openSheet(null)">
            <Plus class="size-4" />
            {{ t('aprs.addDevice') }}
          </Button>
        </div>
      </div>

      <EmptyState v-if="!me.devices.length" compact :icon="Satellite" :message="t('aprs.noDevices')" />

      <div v-else>
        <ListRow
          v-for="device in me.devices"
          :key="device.id"
          :title="device.callSign"
          :subtitle="device.label ?? undefined"
          clickable
          @select="openSheet(device)"
        >
          <template #leading>
            <AprsSymbol :symbol="device.lastSymbol" :device="device.lastDevice" />
          </template>
          <template #meta>
            <div class="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <button
                v-if="device.equipment"
                type="button"
                class="relative z-10 text-primary hover:underline"
                @click="detailEquipmentId = device.equipment.id"
              >
                {{ device.equipment.label || device.equipment.categoryName }}
              </button>
              <span v-if="device.lastHeardAt">{{ t('aprs.lastHeard') }}: {{ dateTime(device.lastHeardAt) }}</span>
              <span v-else>{{ t('aprs.neverHeard') }}</span>
              <RouterLink
                v-if="device.lastGridSquare"
                :to="{ path: '/map', query: { locator: device.lastGridSquare } }"
                class="relative z-10 font-mono text-primary hover:underline"
              >
                {{ device.lastGridSquare }}
              </RouterLink>
            </div>
          </template>
        </ListRow>
      </div>
    </div>

    <AprsDeviceSheet v-model:open="showDeviceSheet" :device="editingDevice" />
    <EquipmentDetailSheet
      :open="detailEquipmentId !== null"
      :equipment-id="detailEquipmentId"
      @update:open="(value) => !value && (detailEquipmentId = null)"
      @edit="editEquipment"
      @deleted="equipmentChanged"
    />
    <EditEquipmentSheet
      :open="editingEquipmentId !== null"
      :equipment-id="editingEquipmentId"
      @update:open="(value) => !value && (editingEquipmentId = null)"
      @updated="equipmentChanged"
      @deleted="equipmentChanged"
    />
  </template>
</template>
