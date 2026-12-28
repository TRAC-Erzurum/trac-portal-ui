<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import { Pencil, Power, PowerOff, Satellite, Trash2 } from 'lucide-vue-next'
import AprsDeviceSheet from '@/components/aprs/AprsDeviceSheet.vue'
import EquipmentRelationsPanel from '@/components/inventory/EquipmentRelationsPanel.vue'
import {
  ActionMenu,
  type ActionMenuItem,
  ConfirmDialog,
  DetailSheet,
  EmptyState,
  ImageViewer,
  type ImageViewerImage,
  StatusBadge,
} from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { EMPTY_VALUE, getUploadedFileUrl, useAprs, useFormat } from '@/composables'
import { translateError } from '@/i18n'
import { INACTIVE_TONE } from '@/lib/status-tones'
import { api, type ApiError } from '@/lib/api'
import { stationRoles } from '@/lib/station'
import { useAuthStore } from '@/stores/auth'
import type { EquipmentStation } from '@/types/communication-channel'
import { DEFAULT_COUNTRY } from '@/types/location'

interface EquipmentPhoto {
  id: string
  filePath: string
  sortOrder: number
}

interface PropertyValue {
  id: string
  propertyDefinitionId: string
  propertyDefinition: { id: string; name: string; type: string }
  value: any
}

interface EquipmentRelation {
  id: string
  targetEquipment: Equipment
  type: string
}

interface EquipmentRelationTarget {
  id: string
  sourceEquipment: Equipment
  type: string
}

interface Equipment {
  id: string
  categoryId: string
  category: { id: string; name: string; parent?: { name: string; parent?: any }; photoPath?: string }
  statusId: string
  status: { id: string; name: string; color?: string }
  ownerType: 'operator' | 'branch'
  operatorId?: string
  operator?: { id: string; callSign: string }
  branchId?: string
  label?: string
  note?: string
  isVisible: boolean
  quantity: number
  photos: EquipmentPhoto[]
  propertyValues: PropertyValue[]
  relationsAsSource: EquipmentRelation[]
  relationsAsTarget: EquipmentRelationTarget[]
  createdAt: string
  station?: EquipmentStation | null
}

interface Props {
  open: boolean
  equipmentId: string | null
}

const props = defineProps<Props>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  edit: [equipmentId: string]
  deleted: []
}>()

const { t } = useI18n()
const { date, dateTime } = useFormat()
const router = useRouter()
const { me: aprs, refresh: refreshAprs, pairedDevice } = useAprs()
const showAprsSheet = ref(false)
const authStore = useAuthStore()

const equipment = ref<Equipment | null>(null)
const isLoading = ref(false)
const currentEquipmentId = ref<string | null>(null)
const photoViewerIndex = ref<number | null>(null)

/** Same rule as the API's update and delete endpoints (`canManageEquipment`). */
const canManage = computed(() => {
  const item = equipment.value
  if (!item) return false
  if (authStore.isSuperAdmin) return true
  if (item.ownerType === 'branch') return authStore.canLeadBranch(item.branchId ?? '')
  return !!item.operatorId && item.operatorId === authStore.user?.operator?.id
})

/** APRS is offered to the owner of personal equipment only. */
const aprsAvailable = computed(
  () =>
    !!aprs.value &&
    equipment.value?.ownerType === 'operator' &&
    equipment.value.operatorId === authStore.user?.operator?.id,
)
const aprsDevice = computed(() => (equipment.value ? pairedDevice(equipment.value.id) : null))

function pairWithAprs() {
  if (aprs.value?.consentAcceptedAt) {
    showAprsSheet.value = true
    return
  }
  emit('update:open', false)
  router.push({ path: '/account', query: { tab: 'aprs' } })
}

const station = computed(() => equipment.value?.station ?? null)

/** Only the owner and super admins act on a station here. */
const canToggleStation = computed(() => canManage.value && equipment.value?.ownerType === 'operator')

const stationFacts = computed(() => {
  const s = station.value
  if (!s) return []
  const abroad = s.country && s.country !== DEFAULT_COUNTRY ? s.country : null
  const place = [s.district, s.city, abroad].filter(Boolean).join(', ')
  return [
    { label: t('station.callSign'), value: s.stationCallSign },
    { label: t('communicationChannels.aprsStationType'), value: stationRoles(s.isIgate, s.isDigipeater) },
    {
      label: t('communicationChannels.aprsIgateMode'),
      value: s.isIgate && s.igateMode ? t(`communicationChannels.aprsIgateModes.${s.igateMode}`) : '',
    },
    { label: t('communicationChannels.aprsFrequency'), value: '144.800' },
    {
      label: t('communicationChannels.location'),
      value: place || `${Number(s.latitude).toFixed(5)}, ${Number(s.longitude).toFixed(5)}`,
    },
  ].filter((fact) => fact.value)
})

const isTogglingStation = ref(false)

async function toggleStation() {
  const s = station.value
  if (!s || isTogglingStation.value) return
  isTogglingStation.value = true
  try {
    await api.patch(`/communication-channel/${s.channelId}/${s.isActive ? 'deactivate' : 'activate'}`)
    toast.success(t(s.isActive ? 'communicationChannels.deactivated' : 'communicationChannels.activated'))
    s.isActive = !s.isActive
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isTogglingStation.value = false
  }
}

const showDeleteDialog = ref(false)
const isDeleting = ref(false)

const headerActions = computed<ActionMenuItem[]>(() => [
  {
    key: 'delete',
    label: t('inventory.deleteEquipment'),
    icon: Trash2,
    destructive: true,
    onSelect: () => (showDeleteDialog.value = true),
  },
])

async function confirmDelete() {
  if (!equipment.value || isDeleting.value) return
  isDeleting.value = true
  try {
    await api.delete(`/equipment/${equipment.value.id}`)
    toast.success(t('inventory.equipmentDeleted'))
    showDeleteDialog.value = false
    emit('update:open', false)
    emit('deleted')
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isDeleting.value = false
  }
}

const categoryPath = computed(() => {
  if (!equipment.value?.category) return ''
  const parts: string[] = []
  let current: any = equipment.value.category
  while (current) {
    parts.unshift(current.name)
    current = current.parent
  }
  return parts.join(' > ')
})

const categoryBreadcrumbParts = computed(() => {
  if (!equipment.value?.category) return []
  const parts: { name: string; isLast: boolean }[] = []
  let current: any = equipment.value.category
  while (current) {
    parts.unshift({ name: current.name, isLast: false })
    current = current.parent
  }
  if (parts.length) parts[parts.length - 1].isLast = true
  return parts
})

const categoryPhotoUrl = computed(() => {
  const path = equipment.value?.category?.photoPath
  return path ? getUploadedFileUrl(path) : null
})

const sheetTitle = computed(() =>
  equipment.value?.label || equipment.value?.category?.name || t('inventory.equipment')
)

const sortedPhotos = computed(() => {
  if (!equipment.value?.photos?.length) return []
  return [...equipment.value.photos].sort((a, b) => a.sortOrder - b.sortOrder)
})

const photoImages = computed<ImageViewerImage[]>(() =>
  sortedPhotos.value.map((photo, index) => ({
    src: getUploadedFileUrl(photo.filePath),
    alt: `${sheetTitle.value} — ${t('inventory.photos')} ${index + 1}`,
  })),
)

const propertiesInRows = computed(() => {
  const list = sortedProperties.value
  const rows: PropertyValue[][] = []
  for (let i = 0; i < list.length; i += 2) {
    rows.push(list.slice(i, i + 2))
  }
  return rows
})

const sortedProperties = computed(() => {
  if (!equipment.value?.propertyValues) return []
  return [...equipment.value.propertyValues].filter(
    (pv) => pv.value != null && pv.value !== '',
  )
})

const hasRelations = computed(() => {
  if (!equipment.value) return false
  return (
    (equipment.value.relationsAsSource?.length || 0) +
    (equipment.value.relationsAsTarget?.length || 0) > 0
  )
})

function formatPropertyValue(value: any, type: string): string {
  if (value == null || value === '') return '—'
  if (type === 'boolean') return value ? '✓' : '—'
  if (type === 'number_array' && Array.isArray(value)) return value.join(' × ')
  if (type === 'date' && typeof value === 'string') {
    const formatted = date(value)
    return formatted === EMPTY_VALUE ? String(value) : formatted
  }
  return String(value)
}

const loadFailed = ref(false)

async function fetchEquipment() {
  const id = currentEquipmentId.value ?? props.equipmentId
  if (!id) return
  isLoading.value = true
  equipment.value = null
  loadFailed.value = false
  try {
    equipment.value = await api.get<Equipment>(`/equipment/${id}`)
  } catch {
    equipment.value = null
    loadFailed.value = true
  } finally {
    isLoading.value = false
  }
}

function handleRelationsUpdated() {
  fetchEquipment()
}

function handleRelatedOpen(equipmentId: string) {
  currentEquipmentId.value = equipmentId
  fetchEquipment()
}

function handleClose(value: boolean) {
  emit('update:open', value)
}

watch(
  () => [props.open, props.equipmentId],
  ([open, id]) => {
    if (open && id) {
      currentEquipmentId.value = id as string
      equipment.value = null
      fetchEquipment()
      refreshAprs()
    }
  },
  { immediate: true },
)
</script>

<template>
  <DetailSheet
    :open="open"
    :title="sheetTitle"
    body-class="space-y-0"
    @update:open="handleClose"
  >
    <template v-if="canManage" #header-actions>
      <ActionMenu :actions="headerActions" :visible="0" />
    </template>

    <div v-if="isLoading" class="space-y-4">
      <Skeleton class="h-6 w-1/2" />
      <Skeleton class="h-40 rounded-lg" />
      <Skeleton class="h-24 rounded-lg" />
    </div>

    <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchEquipment" />

    <template v-else-if="equipment">
      <div class="pb-6 flex flex-col items-center">
        <!-- Category photo: small, circular -->
        <div v-if="categoryPhotoUrl" class="flex justify-center mb-4">
          <div class="size-14 sm:size-16 rounded-full overflow-hidden border shrink-0">
            <img
              :src="categoryPhotoUrl"
              :alt="categoryPath"
              class="size-full object-cover"
            />
          </div>
        </div>

        <!-- Breadcrumb: parent -> parent -> **category** (centered) -->
        <div class="flex flex-wrap items-center justify-center gap-1 text-sm mb-6">
          <template v-for="(part, index) in categoryBreadcrumbParts" :key="index">
            <span v-if="index > 0" class="text-muted-foreground">→</span>
            <span :class="part.isLast ? 'font-semibold' : 'text-muted-foreground'">{{ part.name }}</span>
          </template>
        </div>
      </div>

      <Separator class="my-6" />

      <!-- Fotoğraflar ve not sola yaslı -->
      <div class="space-y-4 text-left">
        <!-- Fotoğraflar: tıklanınca büyüt -->
        <div v-if="sortedPhotos.length" class="flex flex-wrap gap-2">
          <button
            v-for="(photo, index) in sortedPhotos"
            :key="photo.id"
            type="button"
            class="rounded-md border overflow-hidden hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 size-20 shrink-0"
            @click="photoViewerIndex = index"
            :aria-label="photoImages[index]?.alt"
          >
            <img
              :src="photoImages[index]?.src"
              alt=""
              class="size-full object-cover"
            />
          </button>
        </div>

        <div v-if="equipment.note" class="space-y-2">
          <p class="text-sm font-medium text-foreground">{{ t('inventory.equipmentNote') }}</p>
          <p class="text-sm text-muted-foreground leading-relaxed">{{ equipment.note }}</p>
        </div>
      </div>

      <!-- Durum ve adet: düzenli iki sütun, daha okunaklı -->
      <div class="grid grid-cols-2 gap-3 items-stretch mt-4">
        <div
          class="flex items-center gap-2 rounded-lg border-2 px-3 py-2.5 min-h-[2.75rem] bg-muted/20"
          :style="{
            borderColor: equipment.status.color || 'var(--border)',
          }"
        >
          <span
            class="size-2.5 rounded-full shrink-0"
            :style="{ backgroundColor: equipment.status.color || 'var(--muted-foreground)' }"
          />
          <span
            class="text-sm font-medium"
            :style="{ color: equipment.status.color || 'var(--foreground)' }"
          >
            {{ equipment.status.name }}
          </span>
        </div>
        <div class="flex items-center justify-end rounded-lg border-2 bg-muted/20 px-3 py-2.5 min-h-[2.75rem]">
          <span class="text-sm font-medium text-foreground">
            {{ equipment.quantity ?? 1 }} {{ t('inventory.quantity') }}
          </span>
        </div>
      </div>

      <div v-if="aprsAvailable" class="mt-4 flex flex-wrap items-center gap-2">
        <template v-if="aprsDevice">
          <StatusBadge>
            {{ aprsDevice.ssid === '0' ? t('aprs.badge') : t('aprs.badgeSsid', { ssid: aprsDevice.ssid }) }}
          </StatusBadge>
          <span class="text-sm text-muted-foreground">
            {{ aprsDevice.lastHeardAt ? `${t('aprs.lastHeard')}: ${dateTime(aprsDevice.lastHeardAt)}` : t('aprs.neverHeard') }}
          </span>
        </template>
        <Button v-else variant="outline" size="sm" @click="pairWithAprs">
          <Satellite class="size-4" />
          {{ t('aprs.pair') }}
        </Button>
      </div>

      <div v-if="station" class="mt-4 space-y-4 rounded-lg border bg-muted/20 p-3">
        <div class="flex flex-wrap items-center gap-2">
          <StatusBadge tone="high">APRS</StatusBadge>
          <StatusBadge v-if="!station.isActive" :tone="INACTIVE_TONE">{{ t('list.value.inactive') }}</StatusBadge>
        </div>
        <dl class="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
          <div v-for="fact in stationFacts" :key="fact.label">
            <dt class="text-xs text-muted-foreground">{{ fact.label }}</dt>
            <dd class="font-medium tabular-nums wrap-anywhere">{{ fact.value }}</dd>
          </div>
        </dl>
        <Button
          v-if="canToggleStation"
          variant="outline"
          size="sm"
          :loading="isTogglingStation"
          @click="toggleStation"
        >
          <component :is="station.isActive ? PowerOff : Power" class="size-4" />
          {{ t(station.isActive ? 'communicationChannels.deactivate' : 'communicationChannels.activate') }}
        </Button>
      </div>

      <!-- Özellikler: kart görünümü, max 2 per row -->
      <template v-if="propertiesInRows.length">
        <div class="mt-4 rounded-lg border bg-muted/20 p-3 space-y-2">
          <template v-for="(row, rowIndex) in propertiesInRows" :key="rowIndex">
            <div class="grid grid-cols-2 gap-3">
              <div
                v-for="pv in row"
                :key="pv.id"
                class="flex items-baseline gap-2 min-w-0 rounded-md bg-background px-2.5 py-1.5 border"
              >
                <span class="text-xs font-medium text-muted-foreground shrink-0">{{ pv.propertyDefinition.name }}:</span>
                <span class="text-sm truncate">{{ formatPropertyValue(pv.value, pv.propertyDefinition.type) }}</span>
              </div>
            </div>
          </template>
        </div>
      </template>

      <!-- İlişkili ekipmanlar: sadece varsa ayraç + panel -->
      <template v-if="hasRelations && equipment.id">
        <Separator class="my-6" />
        <EquipmentRelationsPanel
          :equipment-id="equipment.id"
          :owner-type="equipment.ownerType"
          :owner-id="(equipment.ownerType === 'operator' ? equipment.operatorId : equipment.branchId) || ''"
          :relations-as-source="equipment.relationsAsSource"
          :relations-as-target="equipment.relationsAsTarget"
          :can-edit="false"
          @updated="handleRelationsUpdated"
          @open-detail="handleRelatedOpen"
        />
      </template>
    </template>

    <template v-if="canManage && equipment" #footer>
      <Button @click="emit('edit', equipment.id)">
        <Pencil class="size-4" />
        {{ t('inventory.editEquipment') }}
      </Button>
    </template>
  </DetailSheet>
  <ConfirmDialog
    v-model:open="showDeleteDialog"
    :title="t('inventory.deleteEquipment')"
    :description="sheetTitle"
    :confirm-label="t('common.delete')"
    destructive
    :loading="isDeleting"
    @confirm="confirmDelete"
  >
    <p v-if="station" class="text-sm">{{ t('station.deleteEquipmentBody') }}</p>
  </ConfirmDialog>
  <AprsDeviceSheet
    v-if="aprsAvailable && equipment"
    v-model:open="showAprsSheet"
    :equipment-id="equipment.id"
  />
  <ImageViewer
    :open="photoViewerIndex !== null"
    :images="photoImages"
    :index="photoViewerIndex ?? 0"
    @update:open="(value) => !value && (photoViewerIndex = null)"
  />
</template>
