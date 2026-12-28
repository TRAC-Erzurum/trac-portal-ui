<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Trash2 } from 'lucide-vue-next'
import { ActionMenu, type ActionMenuItem, EmptyState, FormField, FormSheet } from '@/components/shared'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { requiredRule, useAprs, useConfirm, useFormValidation } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import type { AprsDevice, AprsEquipmentOptions, AprsEquipmentRef } from '@/types/aprs'

const NONE = 'none'
const NEW_EQUIPMENT = 'new'
const OTHER_SSID = 'other'

const props = defineProps<{
  open: boolean
  /** Device to edit; omit to add one. */
  device?: AprsDevice | null
  /** Equipment to pair with, when opened from its detail. */
  equipmentId?: string | null
}>()

const emit = defineEmits<{ 'update:open': [value: boolean] }>()

const { t } = useI18n()
const confirm = useConfirm()
const { me, refresh } = useAprs()

const options = ref<AprsEquipmentOptions | null>(null)
const loadFailed = ref(false)
const isSaving = ref(false)

/** Unpaired device picked instead of typing an SSID (opened from equipment only). */
const existingId = ref(OTHER_SSID)
const ssid = ref('')
const label = ref('')
const equipmentChoice = ref(NONE)
const categoryId = ref('')
const equipmentLabel = ref('')

const unpairedDevices = computed(() =>
  props.equipmentId ? (me.value?.devices ?? []).filter((d) => !d.equipment) : [],
)
const existingDevice = computed(() => unpairedDevices.value.find((d) => d.id === existingId.value) ?? null)
const target = computed(() => props.device ?? existingDevice.value)
const needsSsid = computed(() => !target.value)

const equipmentOptions = computed<AprsEquipmentRef[]>(() => {
  const current = props.device?.equipment
  const unpaired = options.value?.equipment ?? []
  return current ? [current, ...unpaired.filter((e) => e.id !== current.id)] : unpaired
})

// Only a new device can create its equipment in the same save.
const canCreateEquipment = computed(() => !target.value && !!options.value?.categories.length)

function equipmentName(item: AprsEquipmentRef) {
  return item.label ? `${item.label} · ${item.categoryName}` : item.categoryName
}

const { errorOf, touchField, submitForm, resetValidation } = useFormValidation(
  {
    ssid: [
      (value) => (needsSsid.value ? requiredRule(t('form.validation.required'))(value) : true),
      (value) =>
        needsSsid.value && !/^[0-9A-Za-z]{1,2}$/.test(String(value).trim()) ? t('form.validation.invalid') : true,
    ],
    categoryId: [
      (value) =>
        equipmentChoice.value === NEW_EQUIPMENT ? requiredRule(t('form.validation.required'))(value) : true,
    ],
  },
  { ssid, categoryId },
)

async function fetchOptions() {
  loadFailed.value = false
  options.value = null
  try {
    options.value = await api.get<AprsEquipmentOptions>('/aprs/me/equipment')
  } catch {
    loadFailed.value = true
  }
}

watch(
  () => props.open,
  (open) => {
    if (!open) return
    existingId.value = OTHER_SSID
    ssid.value = ''
    label.value = props.device?.label ?? ''
    equipmentChoice.value = props.equipmentId ?? props.device?.equipment?.id ?? NONE
    categoryId.value = ''
    equipmentLabel.value = ''
    resetValidation()
    fetchOptions()
  },
  { immediate: true },
)

watch(existingId, () => {
  label.value = existingDevice.value?.label ?? ''
  if (existingDevice.value && equipmentChoice.value === NEW_EQUIPMENT) {
    equipmentChoice.value = props.equipmentId ?? NONE
  }
})

async function save() {
  if (isSaving.value || !submitForm()) return
  isSaving.value = true
  const equipmentId =
    equipmentChoice.value === NONE || equipmentChoice.value === NEW_EQUIPMENT ? null : equipmentChoice.value
  try {
    if (target.value) {
      await api.patch(`/aprs/me/devices/${target.value.id}`, {
        label: label.value.trim() || null,
        equipmentId,
      })
    } else {
      await api.post('/aprs/me/devices', {
        ssid: ssid.value.trim().toUpperCase(),
        label: label.value.trim() || undefined,
        equipmentId: equipmentId ?? undefined,
        newEquipment:
          equipmentChoice.value === NEW_EQUIPMENT
            ? { categoryId: categoryId.value, label: equipmentLabel.value.trim() || undefined }
            : undefined,
      })
    }
    await refresh()
    toast.success(t('common.success'))
    emit('update:open', false)
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isSaving.value = false
  }
}

async function remove() {
  const device = props.device
  if (!device) return
  const confirmed = await confirm({
    description: t('aprs.deleteConfirm'),
    confirmLabel: t('common.delete'),
    destructive: true,
  })
  if (!confirmed) return
  try {
    await api.delete(`/aprs/me/devices/${device.id}`)
    await refresh()
    toast.success(t('common.success'))
    emit('update:open', false)
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  }
}

const headerActions = computed<ActionMenuItem[]>(() => [
  { key: 'delete', label: t('common.delete'), icon: Trash2, destructive: true, onSelect: remove },
])
</script>

<template>
  <FormSheet
    :open="open"
    :title="device ? device.callSign : t('aprs.addDevice')"
    size="sm"
    body-class="space-y-4"
    novalidate
    :submitting="isSaving"
    :submit-disabled="!options"
    @update:open="emit('update:open', $event)"
    @submit="save"
  >
    <template v-if="device" #header-actions>
      <ActionMenu :actions="headerActions" :visible="0" />
    </template>

    <EmptyState v-if="loadFailed" compact variant="error" @retry="fetchOptions" />
    <Skeleton v-else-if="!options" class="h-40 rounded-lg" />

    <template v-else>
      <FormField
        v-if="unpairedDevices.length || needsSsid"
        v-slot="{ field }"
        :label="t('aprs.ssid')"
        :required="needsSsid"
        :error="needsSsid ? errorOf('ssid') : undefined"
      >
        <Select v-if="unpairedDevices.length" v-model="existingId">
          <SelectTrigger :id="field.id" class="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="item in unpairedDevices" :key="item.id" :value="item.id">
              {{ item.callSign }}
            </SelectItem>
            <SelectItem :value="OTHER_SSID">{{ t('aprs.otherSsid') }}</SelectItem>
          </SelectContent>
        </Select>
        <!-- Below the Select the field's label points at the Select, so the input names itself. -->
        <Input
          v-if="needsSsid"
          v-bind="field"
          :id="unpairedDevices.length ? undefined : field.id"
          :aria-label="unpairedDevices.length ? t('aprs.ssid') : undefined"
          v-model="ssid"
          :maxlength="2"
          autocapitalize="characters"
          autocomplete="off"
          @blur="touchField('ssid')"
        />
      </FormField>

      <FormField v-slot="{ field }" :label="t('aprs.name')">
        <Input v-bind="field" v-model="label" :maxlength="100" />
      </FormField>

      <FormField v-slot="{ field }" :label="t('aprs.equipment')">
        <Select v-model="equipmentChoice">
          <SelectTrigger v-bind="field" class="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem :value="NONE">{{ t('aprs.noEquipment') }}</SelectItem>
            <SelectItem v-for="item in equipmentOptions" :key="item.id" :value="item.id">
              {{ equipmentName(item) }}
            </SelectItem>
            <SelectItem v-if="canCreateEquipment" :value="NEW_EQUIPMENT">{{ t('aprs.newEquipment') }}</SelectItem>
          </SelectContent>
        </Select>
      </FormField>

      <template v-if="equipmentChoice === NEW_EQUIPMENT">
        <FormField
          v-slot="{ field }"
          :label="t('aprs.category')"
          required
          :error="errorOf('categoryId')"
          @blur="touchField('categoryId')"
        >
          <Select v-model="categoryId">
            <SelectTrigger v-bind="field" class="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="category in options.categories" :key="category.id" :value="category.id">
                {{ category.name }}
              </SelectItem>
            </SelectContent>
          </Select>
        </FormField>

        <FormField v-slot="{ field }" :label="t('aprs.equipmentName')">
          <Input v-bind="field" v-model="equipmentLabel" :maxlength="100" />
        </FormField>
      </template>
    </template>
  </FormSheet>
</template>
